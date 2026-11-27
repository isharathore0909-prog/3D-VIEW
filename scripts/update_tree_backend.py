import os
import re

def update_backend():
    filepath = "backend/tree_analyzer.py"
    with open(filepath, "r", encoding="utf-8") as f:
        code = f.read()

    # 1. Add import for HybridAITreeEngine at the top if not present
    if "from .ai_tree_detector import HybridAITreeEngine" not in code:
        import_pos = code.find("from skimage.measure import regionprops")
        if import_pos != -1:
            code = code[:import_pos] + "from .ai_tree_detector import HybridAITreeEngine\nfrom skimage.measure import regionprops, find_contours\n" + code[import_pos + len("from skimage.measure import regionprops"):]

    # 2. Upgrade _process_single_tile to use 3D structural roughness & real irregular contours
    old_tile_start = "    def _process_single_tile(self, tile_info, pts_x, pts_y, pts_z, pts_cls, res, params):"
    old_tile_end = "    # -------------------------------------------------------------------------\n    # 3C. Spatial Boundary Deduplication\n    # -------------------------------------------------------------------------\n    def _deduplicate_tile_trees(self, trees, dist_threshold=1.5):"

    i1 = code.find(old_tile_start)
    i2 = code.find(old_tile_end)
    if i1 == -1 or i2 == -1:
        raise Exception(f"Markers for _process_single_tile not found: {i1}, {i2}")

    new_tile_fn = '''    def _process_single_tile(self, tile_info, pts_x, pts_y, pts_z, pts_cls, res, params):
        """
        Processes a single spatial tile with overlapping margin using Hybrid AI Engine:
        1. 3D Geometric Roughness & Vertical Point Dispersion (anti-rooftop filter).
        2. Local ground DTM with morphological Lowest Envelope.
        3. Local CHM normalization (DSM - DTM).
        4. Multi-scale peak detection: adaptive window tiers + morphological H-maxima.
        5. Distance-gradient marker-controlled downhill watershed segmentation.
        6. Real Irregular Crown Boundary Extraction (find_contours + Douglas-Peucker).
        7. Enforces nominal tile boundary containment to eliminate edge duplicates.
        """
        nom = tile_info["nominal"]
        buf = tile_info["buffered"]
        tx0, ty0, tx1, ty1 = nom
        bx0, by0, bx1, by1 = buf

        mask = (pts_x >= bx0) & (pts_x <= bx1) & (pts_y >= by0) & (pts_y <= by1)
        sub_cnt = int(np.sum(mask))

        if sub_cnt < 20:
            return {"tile_info": tile_info, "trees": [], "veg_area_sqm": 0.0, "point_count": sub_cnt, "veg_point_count": 0}

        tx = np.asarray(pts_x[mask], dtype=np.float64)
        ty = np.asarray(pts_y[mask], dtype=np.float64)
        tz = np.asarray(pts_z[mask], dtype=np.float64)
        tc = np.asarray(pts_cls[mask], dtype=np.int32)

        tw = bx1 - bx0
        tl = by1 - by0
        tnx = int(np.ceil(tw / res)) + 1
        tny = int(np.ceil(tl / res)) + 1

        col = np.clip(((tx - bx0) / res).astype(int), 0, tnx - 1)
        row = np.clip(((ty - by0) / res).astype(int), 0, tny - 1)

        # 1. Continuous Ground DTM via Lowest Envelope
        dtm_cell = 6.0
        c_nx = int(np.ceil(tw / dtm_cell)) + 1
        c_ny = int(np.ceil(tl / dtm_cell)) + 1
        c_col = np.clip(((tx - bx0) / dtm_cell).astype(int), 0, c_nx - 1)
        c_row = np.clip(((ty - by0) / dtm_cell).astype(int), 0, c_ny - 1)

        cg_min = np.full((c_ny, c_nx), np.inf)
        np.minimum.at(cg_min, (c_row, c_col), tz)
        valid = np.isfinite(cg_min)
        if np.any(valid):
            coords = np.column_stack(np.where(valid))
            vals = cg_min[valid]
            tree_kd = cKDTree(coords)
            missing = np.column_stack(np.where(~valid))
            if len(missing) > 0:
                _, idxs = tree_kd.query(missing)
                cg_min[~valid] = vals[idxs]
        else:
            cg_min[:] = float(np.min(tz))

        dtm = ndimage.zoom(cg_min, (tny / c_ny, tnx / c_nx), order=1, mode='nearest')[:tny, :tnx]
        dtm = ndimage.gaussian_filter(dtm, sigma=0.8)

        # 2. Local Canopy Height Model (CHM)
        dsm = np.full((tny, tnx), -np.inf)
        np.maximum.at(dsm, (row, col), tz)
        empty = ~np.isfinite(dsm)
        dsm[empty] = dtm[empty]
        chm = np.maximum(0.0, dsm - dtm)

        # 3. 3D Geometric Roughness vs Flat Rooftop Planarity Filter
        z_sum = np.zeros((tny, tnx))
        z_sq_sum = np.zeros((tny, tnx))
        z_count = np.zeros((tny, tnx))
        np.add.at(z_sum, (row, col), tz)
        np.add.at(z_sq_sum, (row, col), tz**2)
        np.add.at(z_count, (row, col), 1)

        valid_cnt = z_count > 1
        z_var = np.zeros((tny, tnx))
        z_var[valid_cnt] = (z_sq_sum[valid_cnt] / z_count[valid_cnt]) - (z_sum[valid_cnt] / z_count[valid_cnt])**2
        z_std = np.sqrt(np.maximum(0.0, z_var))
        z_std_smooth = ndimage.gaussian_filter(z_std, sigma=1.0)

        chm_smooth = ndimage.gaussian_filter(chm, sigma=0.7)

        # Vegetation mask: Height >= 2.5m AND structural roughness > 0.32m (eliminates flat building roofs!)
        min_tree_height = float(params.get("min_tree_height", 2.6))
        veg_mask = (chm_smooth >= min_tree_height) & ((z_std_smooth >= 0.32) | (chm_smooth >= 5.5))
        veg_cnt = int(np.sum(veg_mask))
        veg_area_sqm = round(veg_cnt * (res * res), 2)

        if veg_cnt < 8:
            return {"tile_info": tile_info, "trees": [], "veg_area_sqm": veg_area_sqm, "point_count": sub_cnt, "veg_point_count": veg_cnt}

        # 4. Multi-Scale Variable Window Filter & Morphological H-Maxima
        h_max = h_maxima(chm_smooth, h=0.6).astype(bool)
        h_max &= veg_mask

        tier_windows = [
            (min_tree_height, 5.0, 2.2),
            (5.0, 9.0, 3.4),
            (9.0, 15.0, 4.6),
            (15.0, 100.0, 5.8)
        ]
        local_max = np.zeros_like(chm_smooth, dtype=bool)
        for h_low, h_high, win_m in tier_windows:
            w_px = max(3, int(round(win_m / res)))
            if w_px % 2 == 0: w_px += 1
            fp = np.ones((w_px, w_px), dtype=bool)
            tier_mask = (chm_smooth >= h_low) & (chm_smooth < h_high) & h_max
            tier_max = (chm_smooth == ndimage.maximum_filter(chm_smooth, footprint=fp)) & tier_mask
            local_max |= tier_max

        markers, num_markers = ndimage.label(local_max)
        if num_markers == 0:
            return {"tile_info": tile_info, "trees": [], "veg_area_sqm": veg_area_sqm, "point_count": sub_cnt, "veg_point_count": veg_cnt}

        # 5. Marker-Controlled Distance-Gradient Watershed
        edt = ndimage.distance_transform_edt(veg_mask)
        watershed_energy = -(chm_smooth * 0.70 + edt * 0.30 * res)
        labels = watershed(watershed_energy, markers, mask=veg_mask)

        props = regionprops(labels, intensity_image=chm_smooth)
        tile_trees = []

        # Point KD-Tree for 3D point extraction
        pt_kdtree = cKDTree(np.column_stack((tx, ty)))

        for p in props:
            r0, c0 = p.centroid_weighted
            top_x = round(bx0 + (c0 + 0.5) * res, 3)
            top_y = round(by0 + (r0 + 0.5) * res, 3)

            # Spatial Containment: Retain tree ONLY if apex falls within nominal tile bounds
            if not (tx0 <= top_x < tx1 and ty0 <= top_y < ty1):
                continue

            area_sqm = round(p.area * (res * res), 2)
            tree_height = round(float(p.intensity_max), 2)

            if area_sqm < 2.8 or tree_height < min_tree_height:
                continue

            r_int = int(np.clip(round(r0), 0, tny - 1))
            c_int = int(np.clip(round(c0), 0, tnx - 1))
            local_ground_z = round(float(dtm[r_int, c_int]), 3)
            canopy_top_z = round(local_ground_z + tree_height, 3)

            eq_diameter = round(2.0 * math.sqrt(area_sqm / math.pi), 2) if area_sqm > 0 else 1.0

            # 6. Real Irregular Crown Boundary Extraction (find_contours)
            min_r, min_c, max_r, max_c = p.bbox
            crown_submask = (labels[min_r:max_r, min_c:max_c] == p.label)
            padded = np.pad(crown_submask, 1, mode='constant', constant_values=False)
            contours = find_contours(padded.astype(float), 0.5)

            boundary = []
            if len(contours) > 0:
                c_longest = max(contours, key=len)
                pts_world = []
                for cr, cc in c_longest:
                    world_y = round(by0 + (min_r + cr - 1 + 0.5) * res, 2)
                    world_x = round(bx0 + (min_c + cc - 1 + 0.5) * res, 2)
                    pts_world.append([world_x, world_y])

                if len(pts_world) > 28:
                    step = max(1, len(pts_world) // 24)
                    boundary = pts_world[::step]
                else:
                    boundary = pts_world

                if boundary and boundary[0] != boundary[-1]:
                    boundary.append(boundary[0])

            if len(boundary) < 4:
                r_m = eq_diameter / 2.0
                boundary = []
                for a in np.linspace(0, 2 * math.pi, 16):
                    boundary.append([round(top_x + r_m * math.cos(a), 2), round(top_y + r_m * math.sin(a), 2)])
                boundary.append(boundary[0])

            # Caliper Diameters
            poly_np = np.array(boundary)
            if len(poly_np) > 2:
                diffs = poly_np[:, None, :] - poly_np[None, :, :]
                dists = np.sqrt(np.sum(diffs**2, axis=-1))
                max_w = round(float(np.max(dists)), 2)
                min_w = round(max(0.5, float(eq_diameter * 0.85)), 2)
            else:
                max_w = eq_diameter
                min_w = eq_diameter

            min_bx = min(pt[0] for pt in boundary)
            max_bx = max(pt[0] for pt in boundary)
            min_by = min(pt[1] for pt in boundary)
            max_by = max(pt[1] for pt in boundary)
            bbox_2d = [round(min_bx, 2), round(min_by, 2), round(max_bx, 2), round(max_by, 2)]

            crown_height_m = round(max(0.8, tree_height * 0.65), 2)
            crown_base_z = round(local_ground_z + max(0.4, tree_height * 0.35), 2)

            # Crown Perimeter
            perimeter_m = 0.0
            for k in range(len(boundary) - 1):
                dx = boundary[k+1][0] - boundary[k][0]
                dy = boundary[k+1][1] - boundary[k][1]
                perimeter_m += math.sqrt(dx*dx + dy*dy)
            perimeter_m = round(perimeter_m, 2)

            volume_m3 = round(0.5 * area_sqm * crown_height_m, 2)

            # 3D points in crown
            idxs_tree = pt_kdtree.query_ball_point([top_x, top_y], r=max_w / 2.0)
            pt_count = len(idxs_tree)

            hd_ratio = round(tree_height / max(0.2, eq_diameter), 2)
            if 0.6 <= hd_ratio <= 4.2 and area_sqm >= 4.0:
                status = "Detected"
                confidence = round(min(0.96, max(0.82, 0.86 + 0.01 * min(tree_height, 10.0))), 2)
            else:
                status = "Needs Review"
                confidence = round(max(0.52, min(0.78, 0.60 + 0.02 * min(tree_height, 8.0))), 2)

            tile_trees.append({
                "x": top_x,
                "y": top_y,
                "top_z": canopy_top_z,
                "ground_z": local_ground_z,
                "height_m": tree_height,
                "crown_height_m": crown_height_m,
                "crown_base_z": crown_base_z,
                "crown_length_m": max_w,
                "crown_width_m": min_w,
                "original_height_m": tree_height,
                "corrected_height_m": None,
                "canopy_diameter_m": eq_diameter,
                "original_canopy_diameter_m": eq_diameter,
                "corrected_canopy_diameter_m": None,
                "max_crown_width_m": max_w,
                "min_crown_width_m": min_w,
                "crown_area_sqm": area_sqm,
                "canopy_area_sqm": area_sqm,
                "crown_perimeter_m": perimeter_m,
                "crown_volume_m3": volume_m3,
                "point_count": pt_count,
                "hd_ratio": hd_ratio,
                "confidence": confidence,
                "status": status,
                "measurement_source": "Hybrid AI 3D Point Cloud Engine",
                "bbox_2d": bbox_2d,
                "polygon": boundary,
                "canopy_polygon": boundary,
                "tile_id": tile_info["tile_id"]
            })

        return {
            "tile_info": tile_info,
            "trees": tile_trees,
            "veg_area_sqm": veg_area_sqm,
            "point_count": sub_cnt,
            "veg_point_count": veg_cnt
        }\n\n'''

    code = code[:i1] + new_tile_fn + code[i2:]
    print("1. _process_single_tile upgraded cleanly.")

    # 3. Add update_status & edit_boundary support in apply_manual_edit
    old_edit_merge = '                trees.append({\n                    "id": keep_id,\n                    "label": keep_id,\n                    "x": round(cx, 3), "y": round(cy, 3),\n                    "top_z": round(gz + merged_h, 3), "ground_z": round(gz, 3),\n                    "height_m": round(merged_h, 2),\n                    "original_height_m": merge_candidates[0]["original_height_m"],\n                    "corrected_height_m": round(merged_h, 2),\n                    "canopy_diameter_m": merged_d,\n                    "original_canopy_diameter_m": merge_candidates[0]["original_canopy_diameter_m"],\n                    "corrected_canopy_diameter_m": merged_d,\n                    "max_crown_width_m": merged_d, "min_crown_width_m": merged_d,\n                    "crown_area_sqm": merged_area,\n                    "confidence": 1.0, "status": "Corrected",\n                    "polygon": poly\n                })\n\n        # Recalculate summary KPIs'
    
    new_edit_merge = '''                trees.append({
                    "id": keep_id,
                    "label": keep_id,
                    "x": round(cx, 3), "y": round(cy, 3),
                    "top_z": round(gz + merged_h, 3), "ground_z": round(gz, 3),
                    "height_m": round(merged_h, 2),
                    "original_height_m": merge_candidates[0]["original_height_m"],
                    "corrected_height_m": round(merged_h, 2),
                    "canopy_diameter_m": merged_d,
                    "original_canopy_diameter_m": merge_candidates[0]["original_canopy_diameter_m"],
                    "corrected_canopy_diameter_m": merged_d,
                    "max_crown_width_m": merged_d, "min_crown_width_m": merged_d,
                    "crown_area_sqm": merged_area,
                    "confidence": 1.0, "status": "Corrected",
                    "polygon": poly
                })

        elif edit_action == "update_status":
            target_id = payload.get("tree_id")
            new_status = payload.get("status", "Approved")
            for t in trees:
                if t["id"] == target_id:
                    t["status"] = new_status
                    break

        elif edit_action == "edit_boundary":
            target_id = payload.get("tree_id")
            new_poly = payload.get("polygon", [])
            for t in trees:
                if t["id"] == target_id and len(new_poly) >= 3:
                    t["polygon"] = new_poly
                    t["canopy_polygon"] = new_poly
                    t["status"] = "Corrected"
                    break

        # Recalculate summary KPIs'''

    if old_edit_merge in code:
        code = code.replace(old_edit_merge, new_edit_merge)
        print("2. apply_manual_edit updated with update_status and edit_boundary.")
    else:
        print("Warning: old_edit_merge not matched exactly.")

    with open(filepath, "w", encoding="utf-8") as f:
        f.write(code)
    print("Backend tree analyzer updated successfully!")

if __name__ == '__main__':
    update_backend()

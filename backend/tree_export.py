"""
Tree Measurement Export Module
Exports AI-Powered Tree Analysis Results to:
  1. Excel (.xlsx)
  2. CSV (.csv)
  3. GeoJSON (.geojson)
  4. Shapefile / GeoPackage
  5. Publication-grade PDF Measurement Report (via PyMuPDF fitz)
"""

import os
import io
import csv
import json
import math
import zipfile
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None

try:
    import laspy
except ImportError:
    laspy = None

try:
    import numpy as np
except ImportError:
    np = None

class TreeExportManager:
    def __init__(self):
        pass

    # -------------------------------------------------------------------------
    # 1. Excel (.xlsx) Export
    # -------------------------------------------------------------------------
    def export_excel(self, data):
        """
        Generates professional Excel workbook:
        Sheet 1: Tree Measurements (Tree ID | X Coordinate | Y Coordinate | Tree Height (m) | Canopy Diameter (m))
        Sheet 2: Executive Summary (Total Tree Count, Avg Height, Avg Canopy Diameter)
        """
        wb = openpyxl.Workbook()
        
        # Styling Palette
        header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
        header_font = Font(name="Segoe UI", size=11, bold=True, color="FFFFFF")
        subhead_fill = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
        subhead_font = Font(name="Segoe UI", size=10, bold=True, color="38BDF8")
        title_font = Font(name="Segoe UI", size=16, bold=True, color="0F172A")
        bold_font = Font(name="Segoe UI", size=11, bold=True, color="0F172A")
        regular_font = Font(name="Segoe UI", size=10, color="1E293B")
        green_fill = PatternFill(start_color="ECFDF5", end_color="ECFDF5", fill_type="solid")
        green_font = Font(name="Segoe UI", size=10, bold=True, color="059669")
        thin_border = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1')
        )

        # --- Sheet 1: Tree Measurements ---
        ws_trees = wb.active
        ws_trees.title = "Tree Measurements"
        ws_trees.views.sheetView[0].showGridLines = True

        # Sheet Header Banner
        ws_trees.merge_cells("A1:J1")
        c1 = ws_trees["A1"]
        c1.value = "AI-POWERED 3D TREE ANALYSIS & MEASUREMENT SCHEDULE"
        c1.font = Font(name="Segoe UI", size=14, bold=True, color="FFFFFF")
        c1.fill = header_fill
        c1.alignment = Alignment(horizontal="center", vertical="center")
        ws_trees.row_dimensions[1].height = 36

        # Column Headers required by Specification:
        # | Tree ID | X Coordinate | Y Coordinate | Tree Height (m) | Crown Height (m) | Canopy Diameter (m) |
        # plus supporting metrics: Crown Length, Crown Width, Footprint Area, Confidence, Status, DBH, Biomass
        headers = [
            "Tree ID",
            "X Coordinate",
            "Y Coordinate",
            "Tree Height (m)",
            "Crown Height (m)",
            "Canopy Diameter (m)",
            "Crown Length (m)",
            "Crown Width (m)",
            "Crown Area (m²)",
            "DBH (cm)",
            "DBH Status",
            "Above-Ground Biomass (kg)",
            "Below-Ground Biomass (kg)",
            "Total Biomass (kg)",
            "Carbon Stock (kg C)",
            "CO2 Equivalent (kg CO2e)",
            "Confidence",
            "Measurement Status",
            "Bounding Box [minX, minY, maxX, maxY]"
        ]

        ws_trees.row_dimensions[3].height = 26
        for col_idx, h_text in enumerate(headers, 1):
            cell = ws_trees.cell(row=3, column=col_idx, value=h_text)
            cell.font = header_font
            cell.fill = subhead_fill
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = thin_border

        trees = data.get("trees", [])
        for row_idx, t in enumerate(trees, 4):
            ws_trees.row_dimensions[row_idx].height = 20
            
            c_id = ws_trees.cell(row=row_idx, column=1, value=t.get("id"))
            c_id.font = bold_font
            c_id.alignment = Alignment(horizontal="center")
            c_id.border = thin_border

            c_x = ws_trees.cell(row=row_idx, column=2, value=float(t.get("x", 0)))
            c_x.number_format = "0.00"
            c_x.font = regular_font
            c_x.alignment = Alignment(horizontal="right")
            c_x.border = thin_border

            c_y = ws_trees.cell(row=row_idx, column=3, value=float(t.get("y", 0)))
            c_y.number_format = "0.00"
            c_y.font = regular_font
            c_y.alignment = Alignment(horizontal="right")
            c_y.border = thin_border

            h_val = float(t.get("height_m", 0))
            c_h = ws_trees.cell(row=row_idx, column=4, value=h_val)
            c_h.number_format = "0.00"
            c_h.font = green_font
            c_h.fill = green_fill
            c_h.alignment = Alignment(horizontal="right")
            c_h.border = thin_border

            cr_h_val = float(t.get("crown_height_m", round(h_val * 0.65, 2)))
            c_crh = ws_trees.cell(row=row_idx, column=5, value=cr_h_val)
            c_crh.number_format = "0.00"
            c_crh.font = regular_font
            c_crh.alignment = Alignment(horizontal="right")
            c_crh.border = thin_border

            c_d = ws_trees.cell(row=row_idx, column=6, value=float(t.get("canopy_diameter_m", 0)))
            c_d.number_format = "0.00"
            c_d.font = green_font
            c_d.fill = green_fill
            c_d.alignment = Alignment(horizontal="right")
            c_d.border = thin_border

            cr_len = float(t.get("crown_length_m", t.get("max_crown_width_m", t.get("canopy_diameter_m", 0))))
            c_clen = ws_trees.cell(row=row_idx, column=7, value=cr_len)
            c_clen.number_format = "0.00"
            c_clen.font = regular_font
            c_clen.alignment = Alignment(horizontal="right")
            c_clen.border = thin_border

            cr_wid = float(t.get("crown_width_m", t.get("min_crown_width_m", t.get("canopy_diameter_m", 0))))
            c_cwid = ws_trees.cell(row=row_idx, column=8, value=cr_wid)
            c_cwid.number_format = "0.00"
            c_cwid.font = regular_font
            c_cwid.alignment = Alignment(horizontal="right")
            c_cwid.border = thin_border

            c_a = ws_trees.cell(row=row_idx, column=9, value=float(t.get("crown_area_sqm", 0)))
            c_a.number_format = "0.00"
            c_a.font = regular_font
            c_a.alignment = Alignment(horizontal="right")
            c_a.border = thin_border

            # Biomass Attributes
            dbh_val = t.get("dbh_cm")
            c_dbh = ws_trees.cell(row=row_idx, column=10, value=float(dbh_val) if dbh_val is not None else "NA")
            if dbh_val is not None: c_dbh.number_format = "0.0"
            c_dbh.font = regular_font
            c_dbh.alignment = Alignment(horizontal="right")
            c_dbh.border = thin_border

            dbh_stat = t.get("dbh_status", "Estimated")
            c_dbhs = ws_trees.cell(row=row_idx, column=11, value=dbh_stat)
            c_dbhs.font = regular_font
            c_dbhs.alignment = Alignment(horizontal="center")
            c_dbhs.border = thin_border

            agb_val = float(t.get("agb_kg", t.get("biomass_kg", 0.0)))
            c_agb = ws_trees.cell(row=row_idx, column=12, value=agb_val)
            c_agb.number_format = "#,##0.0"
            c_agb.font = regular_font
            c_agb.alignment = Alignment(horizontal="right")
            c_agb.border = thin_border

            bgb_val = float(t.get("bgb_kg", agb_val * 0.24))
            c_bgb = ws_trees.cell(row=row_idx, column=13, value=bgb_val)
            c_bgb.number_format = "#,##0.0"
            c_bgb.font = regular_font
            c_bgb.alignment = Alignment(horizontal="right")
            c_bgb.border = thin_border

            tot_bio = float(t.get("total_biomass_kg", agb_val + bgb_val))
            c_totb = ws_trees.cell(row=row_idx, column=14, value=tot_bio)
            c_totb.number_format = "#,##0.0"
            c_totb.font = bold_font
            c_totb.alignment = Alignment(horizontal="right")
            c_totb.border = thin_border

            c_carb = ws_trees.cell(row=row_idx, column=15, value=float(t.get("carbon_stock_kg", tot_bio * 0.47)))
            c_carb.number_format = "#,##0.0"
            c_carb.font = regular_font
            c_carb.alignment = Alignment(horizontal="right")
            c_carb.border = thin_border

            c_co2 = ws_trees.cell(row=row_idx, column=16, value=float(t.get("co2_equivalent_kg", tot_bio * 0.47 * 3.667)))
            c_co2.number_format = "#,##0.0"
            c_co2.font = regular_font
            c_co2.alignment = Alignment(horizontal="right")
            c_co2.border = thin_border

            conf_val = float(t.get("confidence", 0.95))
            c_conf = ws_trees.cell(row=row_idx, column=17, value=f"{conf_val * 100:.0f}%")
            c_conf.font = regular_font
            c_conf.alignment = Alignment(horizontal="center")
            c_conf.border = thin_border

            status = t.get("status", "Valid")
            c_stat = ws_trees.cell(row=row_idx, column=18, value=status)
            c_stat.font = Font(name="Segoe UI", size=10, bold=True, color="059669" if status == "Valid" else "D97706")
            c_stat.alignment = Alignment(horizontal="center")
            c_stat.border = thin_border

            bbox = t.get("bbox_2d")
            bbox_str = f"[{bbox[0]:.2f}, {bbox[1]:.2f}, {bbox[2]:.2f}, {bbox[3]:.2f}]" if bbox and len(bbox) == 4 else "--"
            c_bbox = ws_trees.cell(row=row_idx, column=19, value=bbox_str)
            c_bbox.font = regular_font
            c_bbox.alignment = Alignment(horizontal="center")
            c_bbox.border = thin_border

        # Adjust column widths
        col_widths = [14, 16, 16, 16, 16, 18, 16, 16, 16, 14, 14, 22, 22, 20, 20, 22, 14, 18, 30]
        for idx, w in enumerate(col_widths, 1):
            ws_trees.column_dimensions[get_column_letter(idx)].width = w

        # --- Sheet 2: Executive Summary ---
        ws_sum = wb.create_sheet(title="Executive Summary")
        ws_sum.views.sheetView[0].showGridLines = True
        ws_sum.column_dimensions["A"].width = 6
        ws_sum.column_dimensions["B"].width = 32
        ws_sum.column_dimensions["C"].width = 24

        ws_sum.merge_cells("B2:C2")
        s_title = ws_sum["B2"]
        s_title.value = "EXECUTIVE TREE MEASUREMENT SUMMARY"
        s_title.font = title_font
        s_title.alignment = Alignment(vertical="center")
        ws_sum.row_dimensions[2].height = 32

        summary = data.get("summary", {})
        meta = data.get("file_metadata", {})
        cov = data.get("coverage_report", {})
        t_grid = cov.get("tile_grid", {})

        summary_rows = [
            ("Dataset Name", meta.get("filename", "3D Point Cloud")),
            ("Coordinate Reference System (CRS)", data.get("crs", "UTM Projected Grid (Meters)")),
            ("Total Project Area (ha)", f"{cov.get('total_project_area_ha', meta.get('dimensions_m', {}).get('area_ha', 0.0)):.2f} ha"),
            ("Processed Spatial Area (ha)", f"{cov.get('processed_area_ha', meta.get('dimensions_m', {}).get('area_ha', 0.0)):.2f} ha"),
            ("Spatial Processing Coverage", f"{cov.get('coverage_pct', 100.0):.1f}% (Full Area)"),
            ("Vegetation Footprint Area (ha)", f"{cov.get('vegetation_area_ha', 0.0):.2f} ha"),
            ("Segmented Canopy Area (ha)", f"{cov.get('segmented_canopy_area_ha', 0.0):.2f} ha"),
            ("Total Processing Tiles", f"{t_grid.get('total_tiles', 25)} Tiles ({t_grid.get('processed_tiles', 25)} Processed)"),
            ("Total Trees Detected", summary.get("total_trees", len(trees))),
            ("Successfully Measured Trees", summary.get("measured_trees", len(trees))),
            ("Uncertain Detections", summary.get("uncertain_trees", 0)),
            ("Manually Corrected Trees", summary.get("corrected_trees", 0)),
            ("Average Tree Height (m)", f"{summary.get('avg_tree_height_m', 0.0):.2f} m"),
            ("Maximum Tree Height (m)", f"{summary.get('max_tree_height_m', 0.0):.2f} m"),
            ("Minimum Tree Height (m)", f"{summary.get('min_tree_height_m', 0.0):.2f} m"),
            ("Average Canopy Diameter (m)", f"{summary.get('avg_canopy_diameter_m', 0.0):.2f} m"),
            ("Maximum Canopy Diameter (m)", f"{summary.get('max_canopy_diameter_m', 0.0):.2f} m"),
            ("Minimum Canopy Diameter (m)", f"{summary.get('min_canopy_diameter_m', 0.0):.2f} m"),
            ("Total Green Canopy Footprint (m²)", f"{summary.get('total_canopy_area_sqm', 0.0):,.1f} m²"),
            ("Analysis Engine", "Multi-Scale Spatially Tiled Dense Forest AI (nDSM + Watershed + Allometric Guard)")
        ]

        bio = data.get("biomass_summary", {})
        if bio:
            summary_rows.extend([
                ("--- TREE BIOMASS ESTIMATION ---", ""),
                ("Total Above-Ground Biomass (AGB)", f"{bio.get('total_agb_tonnes', 0.0):,.2f} tonnes"),
                ("Total Below-Ground Biomass (BGB)", f"{bio.get('total_bgb_tonnes', 0.0):,.2f} tonnes"),
                ("Total Forest Biomass", f"{bio.get('total_biomass_tonnes', 0.0):,.2f} tonnes"),
                ("Total Carbon Stock", f"{bio.get('total_carbon_stock_tonnes', 0.0):,.2f} tonnes C"),
                ("Total CO2 Equivalent Sequestered", f"{bio.get('total_co2e_tonnes', 0.0):,.2f} tonnes CO2e"),
                ("Average Biomass per Tree", f"{bio.get('avg_biomass_per_tree_kg', 0.0):,.2f} kg"),
                ("Wood Specific Gravity Used", f"{bio.get('wood_density_used_g_cm3', 0.55):.3f} g/cm³"),
                ("Allometric Model Reference", bio.get("allometric_method", "Chave et al. (2014) + Jucker et al. (2017)"))
            ])

        curr_r = 4
        for label, val in summary_rows:
            ws_sum.row_dimensions[curr_r].height = 22
            cL = ws_sum.cell(row=curr_r, column=2, value=label)
            cL.font = bold_font if "Average" in label or "Total" in label else regular_font
            cL.border = thin_border
            cL.fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")

            cV = ws_sum.cell(row=curr_r, column=3, value=val)
            cV.font = green_font if ("Height" in label or "Diameter" in label or "Total" in label) else bold_font
            cV.alignment = Alignment(horizontal="right")
            cV.border = thin_border
            curr_r += 1

        buf = io.BytesIO()
        wb.save(buf)
        return buf.getvalue()

    # -------------------------------------------------------------------------
    # 2. CSV (.csv) Export
    # -------------------------------------------------------------------------
    def export_csv(self, data):
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Tree ID",
            "X Coordinate",
            "Y Coordinate",
            "Tree Height (m)",
            "Crown Height (m)",
            "Canopy Diameter (m)",
            "Crown Length (m)",
            "Crown Width (m)",
            "Crown Area (sqm)",
            "DBH (cm)",
            "DBH Status",
            "Above-Ground Biomass (kg)",
            "Below-Ground Biomass (kg)",
            "Total Biomass (kg)",
            "Carbon Stock (kg C)",
            "CO2 Equivalent (kg CO2e)",
            "Confidence",
            "Status",
            "Bounding Box"
        ])
        for t in data.get("trees", []):
            agb_val = float(t.get("agb_kg", t.get("biomass_kg", 0.0)))
            bgb_val = float(t.get("bgb_kg", agb_val * 0.24))
            tot_bio = float(t.get("total_biomass_kg", agb_val + bgb_val))
            dbh_val = t.get("dbh_cm")
            h_val = float(t.get("height_m", 0))
            cr_h_val = float(t.get("crown_height_m", round(h_val * 0.65, 2)))
            cr_len = float(t.get("crown_length_m", t.get("max_crown_width_m", t.get("canopy_diameter_m", 0))))
            cr_wid = float(t.get("crown_width_m", t.get("min_crown_width_m", t.get("canopy_diameter_m", 0))))
            bbox = t.get("bbox_2d")
            bbox_str = f"[{bbox[0]:.2f}, {bbox[1]:.2f}, {bbox[2]:.2f}, {bbox[3]:.2f}]" if bbox and len(bbox) == 4 else "--"
            writer.writerow([
                t.get("id"),
                f"{t.get('x', 0):.2f}",
                f"{t.get('y', 0):.2f}",
                f"{h_val:.2f}",
                f"{cr_h_val:.2f}",
                f"{t.get('canopy_diameter_m', 0):.2f}",
                f"{cr_len:.2f}",
                f"{cr_wid:.2f}",
                f"{t.get('crown_area_sqm', 0):.2f}",
                f"{float(dbh_val):.1f}" if dbh_val is not None else "NA",
                t.get("dbh_status", "Estimated"),
                f"{agb_val:.1f}",
                f"{bgb_val:.1f}",
                f"{tot_bio:.1f}",
                f"{float(t.get('carbon_stock_kg', tot_bio * 0.47)):.1f}",
                f"{float(t.get('co2_equivalent_kg', tot_bio * 0.47 * 3.667)):.1f}",
                f"{float(t.get('confidence', 0.95)) * 100:.0f}%",
                t.get("status", "Valid"),
                bbox_str
            ])
        return output.getvalue().encode("utf-8")

    # -------------------------------------------------------------------------
    # 3. GeoJSON (.geojson) Export
    # -------------------------------------------------------------------------
    def export_geojson(self, data):
        """
        Exports both Point geometries (tree locations) and Polygon geometries (canopy footprints)
        with complete measurement and biomass attributes.
        """
        features = []
        crs_info = data.get("crs", "EPSG:32643")

        for t in data.get("trees", []):
            agb_val = float(t.get("agb_kg", t.get("biomass_kg", 0.0)))
            bgb_val = float(t.get("bgb_kg", agb_val * 0.24))
            tot_bio = float(t.get("total_biomass_kg", agb_val + bgb_val))
            dbh_val = t.get("dbh_cm")
            h_val = float(t.get("height_m", 0))

            props = {
                "tree_id": t.get("id"),
                "tree_height_m": t.get("height_m"),
                "crown_height_m": t.get("crown_height_m", round(h_val * 0.65, 2)),
                "crown_base_z": t.get("crown_base_z", round(t.get("ground_z", 0) + h_val * 0.35, 2)),
                "canopy_diameter_m": t.get("canopy_diameter_m"),
                "crown_length_m": t.get("crown_length_m", t.get("max_crown_width_m", t.get("canopy_diameter_m", 0))),
                "crown_width_m": t.get("crown_width_m", t.get("min_crown_width_m", t.get("canopy_diameter_m", 0))),
                "bbox_2d": t.get("bbox_2d"),
                "dbh_cm": float(dbh_val) if dbh_val is not None else None,
                "dbh_status": t.get("dbh_status", "Estimated"),
                "agb_kg": round(agb_val, 2),
                "bgb_kg": round(bgb_val, 2),
                "total_biomass_kg": round(tot_bio, 2),
                "carbon_stock_kg": round(float(t.get("carbon_stock_kg", tot_bio * 0.47)), 2),
                "co2_equivalent_kg": round(float(t.get("co2_equivalent_kg", tot_bio * 0.47 * 3.667)), 2),
                "max_crown_width_m": t.get("max_crown_width_m"),
                "min_crown_width_m": t.get("min_crown_width_m"),
                "crown_area_sqm": t.get("crown_area_sqm"),
                "top_z": t.get("top_z"),
                "ground_z": t.get("ground_z"),
                "confidence": t.get("confidence"),
                "status": t.get("status")
            }

            # 1. Point Feature (Tree Apex)
            pt_feat = {
                "type": "Feature",
                "id": f"{t.get('id')}_pt",
                "properties": {**props, "feature_type": "Tree Apex Point"},
                "geometry": {
                    "type": "Point",
                    "coordinates": [t.get("x"), t.get("y"), t.get("top_z")]
                }
            }
            features.append(pt_feat)

            # 2. Polygon Feature (Canopy Boundary Footprint)
            poly_coords = t.get("polygon", [])
            if len(poly_coords) >= 3:
                # Ensure closed ring
                if poly_coords[0] != poly_coords[-1]:
                    poly_coords = list(poly_coords) + [poly_coords[0]]
                poly_feat = {
                    "type": "Feature",
                    "id": f"{t.get('id')}_crown",
                    "properties": {**props, "feature_type": "Canopy Crown Boundary"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [poly_coords]
                    }
                }
                features.append(poly_feat)

        geojson = {
            "type": "FeatureCollection",
            "name": "Tree_Measurements_Crown_Polygons",
            "crs": {
                "type": "name",
                "properties": {"name": crs_info}
            },
            "summary": data.get("summary", {}),
            "features": features
        }
        return json.dumps(geojson, indent=2).encode("utf-8")

    # -------------------------------------------------------------------------
    # 4. Shapefile / GeoPackage Export
    # -------------------------------------------------------------------------
    def export_gis_package(self, data):
        """
        Packages GeoJSON, PRJ projection file, and CSV into a GIS bundle (.zip).
        """
        zip_buf = io.BytesIO()
        with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
            # 1. GeoJSON
            gj_bytes = self.export_geojson(data)
            zf.writestr("tree_inventory_canopies.geojson", gj_bytes)

            # 2. CSV
            csv_bytes = self.export_csv(data)
            zf.writestr("tree_measurement_schedule.csv", csv_bytes)

            # 3. Excel
            xlsx_bytes = self.export_excel(data)
            zf.writestr("tree_measurement_report.xlsx", xlsx_bytes)

            # 4. PRJ Projection File
            prj_wkt = (
                'PROJCS["WGS_1984_UTM_Zone_43N",GEOGCS["GCS_WGS_1984",'
                'DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],'
                'PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],'
                'PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],'
                'PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",75.0],'
                'PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],'
                'UNIT["Meter",1.0]]'
            )
            zf.writestr("trees.prj", prj_wkt)

            # 5. Metadata Readme
            readme = (
                "AI-POWERED 3D TREE ANALYSIS & MEASUREMENT DATA PACKAGE\n"
                "====================================================\n\n"
                f"Generated: {data.get('created_at', '')}\n"
                f"Total Trees Detected: {data.get('summary', {}).get('total_trees', 0)}\n"
                f"Average Tree Height: {data.get('summary', {}).get('avg_tree_height_m', 0)} m\n"
                f"Average Canopy Diameter: {data.get('summary', {}).get('avg_canopy_diameter_m', 0)} m\n\n"
                "Contents:\n"
                "  - tree_inventory_canopies.geojson: Vector points and crown footprint polygons\n"
                "  - tree_measurement_schedule.csv: Tabular measurement records\n"
                "  - tree_measurement_report.xlsx: Formatted Excel spreadsheet with summary KPIs\n"
                "  - trees.prj: Spatial reference system definition\n"
            )
            zf.writestr("README.txt", readme)

        return zip_buf.getvalue()

    # -------------------------------------------------------------------------
    # 5. PDF Measurement Report Export (Publication-Grade via PyMuPDF fitz)
    # -------------------------------------------------------------------------
    def export_pdf(self, data):
        """
        Creates a publication-grade, beautifully formatted PDF Measurement Report.
        Features:
          - Cover / Executive Header with project metadata & CRS
          - 3 Primary KPI Cards: Total Tree Count, Average Tree Height, Average Canopy Diameter
          - Measurement Statistics & Height/Diameter distribution breakdown
          - Complete Tree Measurement Schedule Table
        """
        if fitz is None:
            raise ImportError("PyMuPDF (fitz) is required for PDF generation.")

        doc = fitz.open()
        summary = data.get("summary", {})
        trees = data.get("trees", [])
        meta = data.get("file_metadata", {})

        page_w, page_h = 595.3, 841.9  # A4 standard points
        margin = 36.0

        # ================= PAGE 1: EXECUTIVE DASHBOARD & SUMMARY =================
        page = doc.new_page(width=page_w, height=page_h)

        # Header Banner
        header_rect = fitz.Rect(0, 0, page_w, 80)
        page.draw_rect(header_rect, color=None, fill=(15/255, 23/255, 42/255))

        # Title text
        page.insert_text(fitz.Point(margin, 36), "3D TREE ANALYSIS & MEASUREMENT REPORT", fontsize=16, color=(1, 1, 1), fontname="helv", fontfile=None)
        page.insert_text(fitz.Point(margin, 56), f"Dataset: {meta.get('filename', 'Airborne LiDAR Point Cloud')} | Generated: {data.get('created_at', '')}", fontsize=9, color=(148/255, 163/255, 184/255))

        # Emerald accent line
        page.draw_line(fitz.Point(0, 80), fitz.Point(page_w, 80), color=(16/255, 185/255, 129/255), width=3)

        # Metadata Strip
        meta_rect = fitz.Rect(margin, 95, page_w - margin, 135)
        page.draw_rect(meta_rect, color=(203/255, 213/255, 225/255), fill=(248/255, 250/255, 252/255), width=1)
        page.insert_text(fitz.Point(margin + 12, 112), f"Coordinate Reference System: {data.get('crs', 'UTM Projected Grid (Meters)')}", fontsize=9, color=(30/255, 41/255, 59/255))
        page.insert_text(fitz.Point(margin + 12, 126), f"Point Density: {meta.get('point_density', 'N/A')} pts/m²  |  Total Survey Points: {meta.get('point_count', len(trees)):,}  |  Survey Area: {meta.get('dimensions_m', {}).get('area_ha', 'N/A')} ha", fontsize=8.5, color=(100/255, 116/255, 139/255))

        # ================= 3 PRIMARY OUTPUT KPI CARDS =================
        card_y = 145
        card_h = 60
        card_w = (page_w - 2 * margin - 20) / 3.0

        # Card 1: TOTAL TREE COUNT
        c1_rect = fitz.Rect(margin, card_y, margin + card_w, card_y + card_h)
        page.draw_rect(c1_rect, color=(203/255, 213/255, 225/255), fill=(248/255, 250/255, 252/255), width=1)
        page.draw_rect(fitz.Rect(margin, card_y, margin + card_w, card_y + 4), color=None, fill=(16/255, 185/255, 129/255))
        page.insert_text(fitz.Point(margin + 10, card_y + 18), "TOTAL TREE COUNT", fontsize=8, color=(100/255, 116/255, 139/255))
        page.insert_text(fitz.Point(margin + 10, card_y + 42), f"{summary.get('total_trees', len(trees)):,}", fontsize=18, color=(15/255, 23/255, 42/255))
        page.insert_text(fitz.Point(margin + 10, card_y + 54), f"Measured: {summary.get('measured_trees', len(trees))}  |  Uncertain: {summary.get('uncertain_trees', 0)}", fontsize=7, color=(16/255, 185/255, 129/255))

        # Card 2: AVERAGE TREE HEIGHT
        c2_x = margin + card_w + 10
        c2_rect = fitz.Rect(c2_x, card_y, c2_x + card_w, card_y + card_h)
        page.draw_rect(c2_rect, color=(203/255, 213/255, 225/255), fill=(248/255, 250/255, 252/255), width=1)
        page.draw_rect(fitz.Rect(c2_x, card_y, c2_x + card_w, card_y + 4), color=None, fill=(56/255, 189/255, 248/255))
        page.insert_text(fitz.Point(c2_x + 10, card_y + 18), "AVERAGE TREE HEIGHT", fontsize=8, color=(100/255, 116/255, 139/255))
        page.insert_text(fitz.Point(c2_x + 10, card_y + 42), f"{summary.get('avg_tree_height_m', 0.0):.2f} m", fontsize=18, color=(15/255, 23/255, 42/255))
        page.insert_text(fitz.Point(c2_x + 10, card_y + 54), f"Max: {summary.get('max_tree_height_m', 0.0):.2f} m  |  Min: {summary.get('min_tree_height_m', 0.0):.2f} m", fontsize=7, color=(14/255, 165/255, 233/255))

        # Card 3: AVERAGE CANOPY DIAMETER
        c3_x = c2_x + card_w + 10
        c3_rect = fitz.Rect(c3_x, card_y, c3_x + card_w, card_y + card_h)
        page.draw_rect(c3_rect, color=(203/255, 213/255, 225/255), fill=(248/255, 250/255, 252/255), width=1)
        page.draw_rect(fitz.Rect(c3_x, card_y, c3_x + card_w, card_y + 4), color=None, fill=(245/255, 158/255, 11/255))
        page.insert_text(fitz.Point(c3_x + 10, card_y + 18), "AVERAGE CANOPY DIAMETER", fontsize=8, color=(100/255, 116/255, 139/255))
        page.insert_text(fitz.Point(c3_x + 10, card_y + 42), f"{summary.get('avg_canopy_diameter_m', 0.0):.2f} m", fontsize=18, color=(15/255, 23/255, 42/255))
        page.insert_text(fitz.Point(c3_x + 10, card_y + 54), f"Formula: D = 2 × √(Crown Area / π)", fontsize=7, color=(217/255, 119/255, 6/255))

        # ================= CARD 4: FOREST BIOMASS & CARBON SUMMARY =================
        bio = data.get("biomass_summary", {})
        bio_y = card_y + card_h + 8
        bio_h = 42
        bio_rect = fitz.Rect(margin, bio_y, page_w - margin, bio_y + bio_h)
        page.draw_rect(bio_rect, color=(16/255, 185/255, 129/255), fill=(240/255, 253/255, 244/255), width=1)
        page.insert_text(fitz.Point(margin + 10, bio_y + 14), "FOREST BIOMASS & CARBON STOCK ESTIMATION (IPCC / CHAVE ET AL. 2014 & JUCKER ET AL. 2017)", fontsize=8, color=(4/255, 120/255, 87/255))
        page.insert_text(fitz.Point(margin + 10, bio_y + 30), f"Above-Ground (AGB): {bio.get('total_agb_tonnes', 0.0):,.1f} t  |  Below-Ground (BGB): {bio.get('total_bgb_tonnes', 0.0):,.1f} t  |  Total Biomass: {bio.get('total_biomass_tonnes', 0.0):,.1f} t  |  Carbon Stock: {bio.get('total_carbon_stock_tonnes', 0.0):,.1f} t C  |  CO2e: {bio.get('total_co2e_tonnes', 0.0):,.1f} t", fontsize=7.5, color=(15/255, 23/255, 42/255))

        # Section: Measurement Methodology & Distribution Statistics
        sec1_y = bio_y + bio_h + 14
        page.insert_text(fitz.Point(margin, sec1_y), "CANOPY & HEIGHT DISTRIBUTION ANALYSIS", fontsize=10, color=(15/255, 23/255, 42/255))
        page.draw_line(fitz.Point(margin, sec1_y + 4), fitz.Point(page_w - margin, sec1_y + 4), color=(226/255, 232/255, 240/255), width=1)

        # Height tier distribution
        heights = [t.get("height_m", 0) for t in trees]
        diams = [t.get("canopy_diameter_m", 0) for t in trees]

        h_tiers = [
            ("< 5 m (Understory / Juvenile)", sum(1 for h in heights if h < 5)),
            ("5 - 10 m (Intermediate)", sum(1 for h in heights if 5 <= h < 10)),
            ("10 - 20 m (Mature Stand)", sum(1 for h in heights if 10 <= h < 20)),
            (">= 20 m (Dominant Canopy)", sum(1 for h in heights if h >= 20))
        ]

        d_tiers = [
            ("< 3 m (Compact / Narrow Crown)", sum(1 for d in diams if d < 3)),
            ("3 - 6 m (Medium Canopy)", sum(1 for d in diams if 3 <= d < 6)),
            ("6 - 10 m (Broad Canopy)", sum(1 for d in diams if 6 <= d < 10)),
            (">= 10 m (Spreading Overstory)", sum(1 for d in diams if d >= 10))
        ]

        t_box_y = sec1_y + 10
        col_w = (page_w - 2 * margin - 16) / 2.0
        t_box_h = 88

        # Height Distribution Box
        page.draw_rect(fitz.Rect(margin, t_box_y, margin + col_w, t_box_y + t_box_h), color=(226/255, 232/255, 240/255), fill=(1.0, 1.0, 1.0), width=1)
        page.insert_text(fitz.Point(margin + 10, t_box_y + 15), "Tree Height Distribution", fontsize=8.5, color=(15/255, 23/255, 42/255))
        for i, (label, count) in enumerate(h_tiers):
            pct = (count / max(1, len(trees))) * 100
            y_pos = t_box_y + 30 + i * 14
            page.insert_text(fitz.Point(margin + 10, y_pos), label, fontsize=7.5, color=(71/255, 85/255, 105/255))
            page.insert_text(fitz.Point(margin + col_w - 60, y_pos), f"{count} ({pct:.1f}%)", fontsize=7.5, color=(15/255, 23/255, 42/255))

        # Diameter Distribution Box
        d_box_x = margin + col_w + 16
        page.draw_rect(fitz.Rect(d_box_x, t_box_y, d_box_x + col_w, t_box_y + t_box_h), color=(226/255, 232/255, 240/255), fill=(1.0, 1.0, 1.0), width=1)
        page.insert_text(fitz.Point(d_box_x + 10, t_box_y + 15), "Canopy Diameter Distribution", fontsize=8.5, color=(15/255, 23/255, 42/255))
        for i, (label, count) in enumerate(d_tiers):
            pct = (count / max(1, len(trees))) * 100
            y_pos = t_box_y + 30 + i * 14
            page.insert_text(fitz.Point(d_box_x + 10, y_pos), label, fontsize=7.5, color=(71/255, 85/255, 105/255))
            page.insert_text(fitz.Point(d_box_x + col_w - 60, y_pos), f"{count} ({pct:.1f}%)", fontsize=7.5, color=(15/255, 23/255, 42/255))

        # Section: Table of Top Individual Trees
        sec2_y = t_box_y + t_box_h + 16
        page.insert_text(fitz.Point(margin, sec2_y), "INDIVIDUAL TREE MEASUREMENT & BIOMASS SCHEDULE", fontsize=10, color=(15/255, 23/255, 42/255))
        page.draw_line(fitz.Point(margin, sec2_y + 4), fitz.Point(page_w - margin, sec2_y + 4), color=(226/255, 232/255, 240/255), width=1)

        # Draw Table Header (8 Columns)
        tbl_y = sec2_y + 12
        row_h = 16
        cols = [
            (margin, 52, "Tree ID"),
            (margin + 52, 68, "X (Easting)"),
            (margin + 120, 68, "Y (Northing)"),
            (margin + 188, 68, "Height (m)"),
            (margin + 256, 68, "Canopy (m)"),
            (margin + 324, 60, "DBH (cm)"),
            (margin + 384, 70, "Biomass (kg)"),
            (margin + 454, 69, "Carbon (kg)")
        ]

        page.draw_rect(fitz.Rect(margin, tbl_y, page_w - margin, tbl_y + row_h), color=None, fill=(15/255, 23/255, 42/255))
        for cx, cw, title in cols:
            page.insert_text(fitz.Point(cx + 4, tbl_y + 11), title, fontsize=7.5, color=(1, 1, 1))

        # Render rows on Page 1 (up to 20 rows)
        curr_y = tbl_y + row_h
        row_limit_p1 = min(20, len(trees))
        for r_i in range(row_limit_p1):
            t = trees[r_i]
            bg_col = (248/255, 250/255, 252/255) if r_i % 2 == 1 else (1, 1, 1)
            page.draw_rect(fitz.Rect(margin, curr_y, page_w - margin, curr_y + row_h), color=(241/255, 245/255, 249/255), fill=bg_col, width=0.5)

            dbh_val = float(t.get("dbh_cm", 0.0))
            dbh_tag = "M" if t.get("dbh_status") == "Measured" else "E"
            bio_val = float(t.get("total_biomass_kg", t.get("agb_kg", 0.0)))
            carb_val = float(t.get("carbon_stock_kg", bio_val * 0.47))

            page.insert_text(fitz.Point(cols[0][0] + 4, curr_y + 11), str(t.get("id")), fontsize=7.5, color=(15/255, 23/255, 42/255))
            page.insert_text(fitz.Point(cols[1][0] + 4, curr_y + 11), f"{t.get('x', 0):.2f}", fontsize=7.5, color=(71/255, 85/255, 105/255))
            page.insert_text(fitz.Point(cols[2][0] + 4, curr_y + 11), f"{t.get('y', 0):.2f}", fontsize=7.5, color=(71/255, 85/255, 105/255))
            page.insert_text(fitz.Point(cols[3][0] + 4, curr_y + 11), f"{t.get('height_m', 0):.2f} m", fontsize=7.5, color=(5/255, 150/255, 105/255))
            page.insert_text(fitz.Point(cols[4][0] + 4, curr_y + 11), f"{t.get('canopy_diameter_m', 0):.2f} m", fontsize=7.5, color=(5/255, 150/255, 105/255))
            page.insert_text(fitz.Point(cols[5][0] + 4, curr_y + 11), f"{dbh_val:.1f} ({dbh_tag})", fontsize=7.5, color=(2/255, 132/255, 199/255))
            page.insert_text(fitz.Point(cols[6][0] + 4, curr_y + 11), f"{bio_val:.1f} kg", fontsize=7.5, color=(16/255, 185/255, 129/255))
            page.insert_text(fitz.Point(cols[7][0] + 4, curr_y + 11), f"{carb_val:.1f} kg", fontsize=7.5, color=(14/255, 165/255, 233/255))

            curr_y += row_h

        # Footer on Page 1
        page.insert_text(fitz.Point(margin, page_h - 20), "Acute3D AI Tree Measurement Engine — Allometry: Chave (2014) + Jucker (2017) + IPCC", fontsize=7.5, color=(148/255, 163/255, 184/255))
        page.insert_text(fitz.Point(page_w - margin - 40, page_h - 20), "Page 1", fontsize=7.5, color=(148/255, 163/255, 184/255))

        # Additional pages if dataset has more trees (render up to 4 additional schedule pages)
        remaining = len(trees) - row_limit_p1
        page_idx = 2
        rows_per_page = 40
        while remaining > 0 and page_idx <= 5:
            start_idx = row_limit_p1 + (page_idx - 2) * rows_per_page
            end_idx = min(len(trees), start_idx + rows_per_page)
            if start_idx >= len(trees):
                break

            sub_page = doc.new_page(width=page_w, height=page_h)
            # Mini Header
            sub_page.draw_rect(fitz.Rect(0, 0, page_w, 40), color=None, fill=(15/255, 23/255, 42/255))
            sub_page.insert_text(fitz.Point(margin, 25), f"INDIVIDUAL TREE MEASUREMENT & BIOMASS SCHEDULE (Cont.) — Records {start_idx + 1} to {end_idx}", fontsize=10, color=(1, 1, 1))
            sub_page.draw_line(fitz.Point(0, 40), fitz.Point(page_w, 40), color=(16/255, 185/255, 129/255), width=2)

            # Table Header
            tbl_y2 = 55
            sub_page.draw_rect(fitz.Rect(margin, tbl_y2, page_w - margin, tbl_y2 + row_h), color=None, fill=(30/255, 41/255, 59/255))
            for cx, cw, title in cols:
                sub_page.insert_text(fitz.Point(cx + 4, tbl_y2 + 11), title, fontsize=7.5, color=(1, 1, 1))

            curr_y2 = tbl_y2 + row_h
            for r_i in range(start_idx, end_idx):
                t = trees[r_i]
                bg_col = (248/255, 250/255, 252/255) if (r_i - start_idx) % 2 == 1 else (1, 1, 1)
                sub_page.draw_rect(fitz.Rect(margin, curr_y2, page_w - margin, curr_y2 + row_h), color=(241/255, 245/255, 249/255), fill=bg_col, width=0.5)

                dbh_val = float(t.get("dbh_cm", 0.0))
                dbh_tag = "M" if t.get("dbh_status") == "Measured" else "E"
                bio_val = float(t.get("total_biomass_kg", t.get("agb_kg", 0.0)))
                carb_val = float(t.get("carbon_stock_kg", bio_val * 0.47))

                sub_page.insert_text(fitz.Point(cols[0][0] + 4, curr_y2 + 11), str(t.get("id")), fontsize=7.5, color=(15/255, 23/255, 42/255))
                sub_page.insert_text(fitz.Point(cols[1][0] + 4, curr_y2 + 11), f"{t.get('x', 0):.2f}", fontsize=7.5, color=(71/255, 85/255, 105/255))
                sub_page.insert_text(fitz.Point(cols[2][0] + 4, curr_y2 + 11), f"{t.get('y', 0):.2f}", fontsize=7.5, color=(71/255, 85/255, 105/255))
                sub_page.insert_text(fitz.Point(cols[3][0] + 4, curr_y2 + 11), f"{t.get('height_m', 0):.2f} m", fontsize=7.5, color=(5/255, 150/255, 105/255))
                sub_page.insert_text(fitz.Point(cols[4][0] + 4, curr_y2 + 11), f"{t.get('canopy_diameter_m', 0):.2f} m", fontsize=7.5, color=(5/255, 150/255, 105/255))
                sub_page.insert_text(fitz.Point(cols[5][0] + 4, curr_y2 + 11), f"{dbh_val:.1f} ({dbh_tag})", fontsize=7.5, color=(2/255, 132/255, 199/255))
                sub_page.insert_text(fitz.Point(cols[6][0] + 4, curr_y2 + 11), f"{bio_val:.1f} kg", fontsize=7.5, color=(16/255, 185/255, 129/255))
                sub_page.insert_text(fitz.Point(cols[7][0] + 4, curr_y2 + 11), f"{carb_val:.1f} kg", fontsize=7.5, color=(14/255, 165/255, 233/255))

                curr_y2 += row_h

            sub_page.insert_text(fitz.Point(margin, page_h - 20), "Acute3D AI Tree Measurement Engine", fontsize=7.5, color=(148/255, 163/255, 184/255))
            sub_page.insert_text(fitz.Point(page_w - margin - 40, page_h - 20), f"Page {page_idx}", fontsize=7.5, color=(148/255, 163/255, 184/255))
            page_idx += 1

        pdf_bytes = doc.tobytes()
        doc.close()
        return pdf_bytes

    # -------------------------------------------------------------------------
    # 6. 3D Wavefront OBJ Export
    # -------------------------------------------------------------------------
    def export_obj(self, data):
        """
        Exports all detected individual 3D tree geometries (trunks, crowns, outlines)
        as a clean, standard Wavefront OBJ file compatible with Blender, MeshLab, AutoCAD, Rhino.
        """
        trees = data.get("trees", [])
        lines = [
            "# AI-POWERED 3D INDIVIDUAL TREE INVENTORY",
            f"# Generated: {data.get('created_at', '')}",
            f"# Total Trees: {len(trees)}",
            "mtllib trees.mtl",
            ""
        ]

        v_offset = 1
        for t in trees:
            tid = str(t.get("id", "Tree"))
            tx = float(t.get("x", 0.0))
            ty = float(t.get("y", 0.0))
            gz = float(t.get("ground_z", 0.0))
            top_z = float(t.get("top_z", gz + float(t.get("height_m", 5.0))))
            h = top_z - gz
            base_z = gz + max(0.6, h * 0.35)
            r_canopy = max(0.8, float(t.get("canopy_diameter_m", 3.0)) / 2.0)
            r_trunk = 0.15

            lines.append(f"o {tid}")
            lines.append(f"g {tid}_trunk")
            lines.append("usemtl WoodTrunk")

            # Trunk: 6-sided cylinder
            trunk_v = []
            for i in range(6):
                ang = i * (2.0 * math.pi / 6.0)
                dx = r_trunk * math.cos(ang)
                dy = r_trunk * math.sin(ang)
                # Base ring
                lines.append(f"v {tx + dx:.3f} {ty + dy:.3f} {gz:.3f}")
                # Top ring
                lines.append(f"v {tx + dx:.3f} {ty + dy:.3f} {base_z:.3f}")
                trunk_v.append((v_offset + i * 2, v_offset + i * 2 + 1))

            v_offset += 12

            # Trunk side faces
            for i in range(6):
                b1, t1 = trunk_v[i]
                b2, t2 = trunk_v[(i + 1) % 6]
                lines.append(f"f {b1} {b2} {t2} {t1}")

            # Canopy: 8-sided cone/ellipsoid
            lines.append(f"g {tid}_canopy")
            lines.append("usemtl LeafCanopy")

            # Base ring of canopy
            canopy_base_v = []
            for i in range(8):
                ang = i * (2.0 * math.pi / 8.0)
                dx = r_canopy * math.cos(ang)
                dy = r_canopy * math.sin(ang)
                lines.append(f"v {tx + dx:.3f} {ty + dy:.3f} {base_z:.3f}")
                canopy_base_v.append(v_offset + i)
            v_offset += 8

            # Apex vertex
            lines.append(f"v {tx:.3f} {ty:.3f} {top_z:.3f}")
            apex_v = v_offset
            v_offset += 1

            # Bottom center vertex
            lines.append(f"v {tx:.3f} {ty:.3f} {base_z:.3f}")
            bot_center_v = v_offset
            v_offset += 1

            # Canopy side faces (connecting base ring to apex)
            for i in range(8):
                c1 = canopy_base_v[i]
                c2 = canopy_base_v[(i + 1) % 8]
                lines.append(f"f {c1} {c2} {apex_v}")
                lines.append(f"f {c2} {c1} {bot_center_v}")

            lines.append("")

        return "\n".join(lines).encode("utf-8")

    # -------------------------------------------------------------------------
    # 7. Stanford PLY 3D Mesh / Point Cloud Export
    # -------------------------------------------------------------------------
    def export_ply(self, data):
        """
        Exports 3D individual trees as Stanford PLY mesh format with vertex colors.
        """
        trees = data.get("trees", [])
        vertices = []
        faces = []

        for t in trees:
            tx = float(t.get("x", 0.0))
            ty = float(t.get("y", 0.0))
            gz = float(t.get("ground_z", 0.0))
            top_z = float(t.get("top_z", gz + float(t.get("height_m", 5.0))))
            h = top_z - gz
            base_z = gz + max(0.6, h * 0.35)
            r_canopy = max(0.8, float(t.get("canopy_diameter_m", 3.0)) / 2.0)
            r_trunk = 0.15

            v_start = len(vertices)

            # Trunk vertices (brown: 133, 77, 14)
            for i in range(6):
                ang = i * (2.0 * math.pi / 6.0)
                dx = r_trunk * math.cos(ang)
                dy = r_trunk * math.sin(ang)
                vertices.append((tx + dx, ty + dy, gz, 133, 77, 14))
                vertices.append((tx + dx, ty + dy, base_z, 133, 77, 14))

            for i in range(6):
                b1 = v_start + i * 2
                t1 = b1 + 1
                b2 = v_start + ((i + 1) % 6) * 2
                t2 = b2 + 1
                faces.append((b1, b2, t2))
                faces.append((b1, t2, t1))

            # Canopy vertices (emerald green: 34, 197, 94)
            c_start = len(vertices)
            for i in range(8):
                ang = i * (2.0 * math.pi / 8.0)
                dx = r_canopy * math.cos(ang)
                dy = r_canopy * math.sin(ang)
                vertices.append((tx + dx, ty + dy, base_z, 34, 197, 94))

            # Apex
            apex_idx = len(vertices)
            vertices.append((tx, ty, top_z, 16, 185, 129))

            for i in range(8):
                c1 = c_start + i
                c2 = c_start + ((i + 1) % 8)
                faces.append((c1, c2, apex_idx))

        header = [
            "ply",
            "format ascii 1.0",
            f"comment AI-Powered 3D Tree Inventory — Total: {len(trees)} trees",
            f"element vertex {len(vertices)}",
            "property float x",
            "property float y",
            "property float z",
            "property uchar red",
            "property uchar green",
            "property uchar blue",
            f"element face {len(faces)}",
            "property list uchar int vertex_indices",
            "end_header"
        ]

        lines = header.copy()
        for v in vertices:
            lines.append(f"{v[0]:.3f} {v[1]:.3f} {v[2]:.3f} {v[3]} {v[4]} {v[5]}")
        for f in faces:
            lines.append(f"3 {f[0]} {f[1]} {f[2]}")

        return "\n".join(lines).encode("utf-8")

    # -------------------------------------------------------------------------
    # 8. ASPRS LAS Point Cloud Export
    # -------------------------------------------------------------------------
    def export_las(self, data):
        """
        Exports classified 3D tree point cloud using laspy.
        Points are classified per ASPRS standards:
          - Class 5: High Vegetation (Canopy Points)
          - Class 4: Medium Vegetation (Trunks/Stems)
          - Class 2: Ground elevation reference
        Each point carries the tree numeric ID in point_source_id.
        """
        trees = data.get("trees", [])
        pts_x, pts_y, pts_z, pts_cls, pts_sid = [], [], [], [], []

        for idx, t in enumerate(trees, 1):
            tx = float(t.get("x", 0.0))
            ty = float(t.get("y", 0.0))
            gz = float(t.get("ground_z", 0.0))
            top_z = float(t.get("top_z", gz + float(t.get("height_m", 5.0))))
            h = top_z - gz
            base_z = gz + max(0.6, h * 0.35)
            r_canopy = max(0.8, float(t.get("canopy_diameter_m", 3.0)) / 2.0)

            # Ground point
            pts_x.append(tx)
            pts_y.append(ty)
            pts_z.append(gz)
            pts_cls.append(2)  # Ground
            pts_sid.append(idx % 65535)

            # Trunk points (step 0.4m)
            step_z = gz + 0.4
            while step_z < base_z:
                pts_x.append(tx)
                pts_y.append(ty)
                pts_z.append(step_z)
                pts_cls.append(4)  # Medium Veg
                pts_sid.append(idx % 65535)
                step_z += 0.4

            # Canopy apex
            pts_x.append(tx)
            pts_y.append(ty)
            pts_z.append(top_z)
            pts_cls.append(5)  # High Veg
            pts_sid.append(idx % 65535)

            # Canopy ring points (surface points)
            for r_i in range(12):
                ang = r_i * (2.0 * math.pi / 12.0)
                for h_frac in [0.25, 0.50, 0.75]:
                    rad_h = r_canopy * math.sqrt(1.0 - h_frac ** 2)
                    pz = base_z + (top_z - base_z) * h_frac
                    pts_x.append(tx + rad_h * math.cos(ang))
                    pts_y.append(ty + rad_h * math.sin(ang))
                    pts_z.append(pz)
                    pts_cls.append(5)  # High Veg
                    pts_sid.append(idx % 65535)

        if laspy is not None:
            header = laspy.LasHeader(point_format=3, version="1.2")
            if pts_x:
                header.offsets = [min(pts_x), min(pts_y), min(pts_z)]
                header.scales = [0.001, 0.001, 0.001]
            las = laspy.LasData(header)
            las.x = np.array(pts_x, dtype=np.float64)
            las.y = np.array(pts_y, dtype=np.float64)
            las.z = np.array(pts_z, dtype=np.float64)
            las.classification = np.array(pts_cls, dtype=np.uint8)
            las.point_source_id = np.array(pts_sid, dtype=np.uint16)

            buf = io.BytesIO()
            las.write(buf)
            return buf.getvalue()
        else:
            # Fallback to plain XYZ text if laspy is unavailable
            out = io.StringIO()
            out.write("X Y Z Classification TreeID\n")
            for i in range(len(pts_x)):
                out.write(f"{pts_x[i]:.3f} {pts_y[i]:.3f} {pts_z[i]:.3f} {pts_cls[i]} {pts_sid[i]}\n")
            return out.getvalue().encode("utf-8")

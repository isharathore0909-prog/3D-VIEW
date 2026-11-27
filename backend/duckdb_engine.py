"""
DuckDB Geospatial & Analytical Engine
=====================================
Manages analytical queries, spatial indexing, tabular metadata,
tree inventory records, tile statistics, model revision history,
and aggregation queries using embedded DuckDB.
"""

import os
import json
import time
import math
import threading
import duckdb

class DuckDBEngine:
    def __init__(self, db_path="projects/geospatial_trees.duckdb"):
        self.db_path = db_path
        self._lock = threading.Lock()
        self.con = None

        if db_path != ":memory:":
            os.makedirs(os.path.dirname(os.path.abspath(db_path)), exist_ok=True)

        try:
            with self._lock:
                self.con = duckdb.connect(self.db_path)
                self._init_schema()
        except Exception as e:
            try:
                # Try read-only mode if locked by another writer
                with self._lock:
                    self.con = duckdb.connect(self.db_path, read_only=True)
            except Exception:
                # In-memory fallback prevents crash when multiple processes access the file
                with self._lock:
                    self.con = duckdb.connect(":memory:")
                    self._init_schema()

    def _init_schema(self):
        """Initializes relational tables and analytical indices"""
        self.con.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                project_id VARCHAR PRIMARY KEY,
                name VARCHAR,
                filepath VARCHAR,
                format VARCHAR,
                crs VARCHAR,
                epsg VARCHAR,
                point_count BIGINT,
                min_x DOUBLE,
                max_x DOUBLE,
                min_y DOUBLE,
                max_y DOUBLE,
                min_z DOUBLE,
                max_z DOUBLE,
                area_sqm DOUBLE,
                area_ha DOUBLE,
                point_density DOUBLE,
                status VARCHAR,
                original_model_path VARCHAR,
                final_model_path VARCHAR,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS models (
                model_id VARCHAR PRIMARY KEY,
                project_id VARCHAR,
                version INTEGER,
                model_type VARCHAR,
                format VARCHAR,
                vertex_count BIGINT,
                face_count BIGINT,
                file_path VARCHAR,
                min_x DOUBLE,
                max_x DOUBLE,
                min_y DOUBLE,
                max_y DOUBLE,
                min_z DOUBLE,
                max_z DOUBLE,
                is_final BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS model_edits (
                edit_id VARCHAR PRIMARY KEY,
                project_id VARCHAR,
                model_id VARCHAR,
                action_type VARCHAR,
                params_json VARCHAR,
                undone BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS tiles (
                tile_id VARCHAR,
                project_id VARCHAR,
                row INTEGER,
                col INTEGER,
                min_x DOUBLE,
                min_y DOUBLE,
                max_x DOUBLE,
                max_y DOUBLE,
                point_count BIGINT,
                veg_point_count BIGINT,
                tree_count INTEGER,
                status VARCHAR,
                PRIMARY KEY (project_id, tile_id)
            );

            CREATE TABLE IF NOT EXISTS trees (
                tree_id VARCHAR,
                project_id VARCHAR,
                job_id VARCHAR,
                x DOUBLE,
                y DOUBLE,
                ground_z DOUBLE,
                top_z DOUBLE,
                height_m DOUBLE,
                canopy_diameter_m DOUBLE,
                crown_area_sqm DOUBLE,
                dbh_cm DOUBLE,
                dbh_status VARCHAR,
                agb_kg DOUBLE,
                bgb_kg DOUBLE,
                total_biomass_kg DOUBLE,
                carbon_stock_kg DOUBLE,
                co2_equivalent_kg DOUBLE,
                confidence DOUBLE,
                status VARCHAR,
                species VARCHAR,
                polygon_json VARCHAR,
                tile_id VARCHAR,
                PRIMARY KEY (project_id, tree_id)
            );

            CREATE TABLE IF NOT EXISTS jobs (
                job_id VARCHAR PRIMARY KEY,
                project_id VARCHAR,
                idempotency_key VARCHAR UNIQUE,
                action_type VARCHAR,
                status VARCHAR,
                progress_pct INTEGER,
                step_index INTEGER,
                step_name VARCHAR,
                points_total BIGINT,
                points_processed BIGINT,
                trees_detected INTEGER,
                summary_json VARCHAR,
                error VARCHAR,
                start_time DOUBLE,
                completed_time DOUBLE
            );
        """)

        # Performance indices
        self.con.execute("""
            CREATE INDEX IF NOT EXISTS idx_trees_proj ON trees(project_id);
            CREATE INDEX IF NOT EXISTS idx_trees_coords ON trees(x, y);
            CREATE INDEX IF NOT EXISTS idx_trees_height ON trees(height_m);
            CREATE INDEX IF NOT EXISTS idx_trees_biomass ON trees(total_biomass_kg);
            CREATE INDEX IF NOT EXISTS idx_models_proj ON models(project_id);
            CREATE INDEX IF NOT EXISTS idx_tiles_proj ON tiles(project_id);
        """)

    # -------------------------------------------------------------------------
    # Project & Model Metadata Operations
    # -------------------------------------------------------------------------
    def upsert_project(self, meta):
        proj_id = meta.get("project_id") or meta.get("filename") or "default_project"
        b = meta.get("bounds", {})
        d = meta.get("dimensions_m", {})
        
        with self._lock:
            self.con.execute("""
            INSERT INTO projects (
                project_id, name, filepath, format, crs, epsg,
                point_count, min_x, max_x, min_y, max_y, min_z, max_z,
                area_sqm, area_ha, point_density, status, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now())
            ON CONFLICT (project_id) DO UPDATE SET
                name = EXCLUDED.name,
                filepath = EXCLUDED.filepath,
                format = EXCLUDED.format,
                crs = EXCLUDED.crs,
                epsg = EXCLUDED.epsg,
                point_count = EXCLUDED.point_count,
                min_x = EXCLUDED.min_x, max_x = EXCLUDED.max_x,
                min_y = EXCLUDED.min_y, max_y = EXCLUDED.max_y,
                min_z = EXCLUDED.min_z, max_z = EXCLUDED.max_z,
                area_sqm = EXCLUDED.area_sqm, area_ha = EXCLUDED.area_ha,
                point_density = EXCLUDED.point_density,
                status = EXCLUDED.status,
                updated_at = now()
        """, [
            proj_id, meta.get("filename", proj_id), meta.get("filepath", ""),
            meta.get("format", "LAS"), meta.get("crs", ""), str(meta.get("epsg", "")),
            int(meta.get("point_count", 0)),
            float(b.get("min_x", 0.0)), float(b.get("max_x", 0.0)),
            float(b.get("min_y", 0.0)), float(b.get("max_y", 0.0)),
            float(b.get("min_z", 0.0)), float(b.get("max_z", 0.0)),
            float(d.get("area_sqm", 0.0)), float(d.get("area_ha", 0.0)),
            float(meta.get("point_density", 0.0)), meta.get("status", "Active")
        ])
        return proj_id

    def save_model_record(self, model_info):
        with self._lock:
            self.con.execute("""
            INSERT INTO models (
                model_id, project_id, version, model_type, format,
                vertex_count, face_count, file_path,
                min_x, max_x, min_y, max_y, min_z, max_z, is_final
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (model_id) DO UPDATE SET
                version = EXCLUDED.version,
                model_type = EXCLUDED.model_type,
                format = EXCLUDED.format,
                vertex_count = EXCLUDED.vertex_count,
                face_count = EXCLUDED.face_count,
                file_path = EXCLUDED.file_path,
                min_x = EXCLUDED.min_x, max_x = EXCLUDED.max_x,
                min_y = EXCLUDED.min_y, max_y = EXCLUDED.max_y,
                min_z = EXCLUDED.min_z, max_z = EXCLUDED.max_z,
                is_final = EXCLUDED.is_final
        """, [
            model_info["model_id"], model_info["project_id"], model_info.get("version", 1),
            model_info.get("model_type", "mesh"), model_info.get("format", "OBJ"),
            int(model_info.get("vertex_count", 0)), int(model_info.get("face_count", 0)),
            model_info.get("file_path", ""),
            float(model_info.get("min_x", 0.0)), float(model_info.get("max_x", 0.0)),
            float(model_info.get("min_y", 0.0)), float(model_info.get("max_y", 0.0)),
            float(model_info.get("min_z", 0.0)), float(model_info.get("max_z", 0.0)),
            bool(model_info.get("is_final", False))
        ])

    def get_latest_model(self, project_id, is_final=None):
        query = "SELECT * FROM models WHERE project_id = ?"
        params = [project_id]
        if is_final is not None:
            query += " AND is_final = ?"
            params.append(is_final)
        query += " ORDER BY version DESC LIMIT 1"
        with self._lock:
            res = self.con.execute(query, params).fetchone()
            if not res: return None
            cols = [c[0] for c in self.con.description]
            return dict(zip(cols, res))

    # -------------------------------------------------------------------------
    # Tree Inventory Bulk Ingestion & Spatial Analytics
    # -------------------------------------------------------------------------
    def bulk_insert_trees(self, project_id, job_id, tree_records):
        """High-performance bulk ingestion of tree records into DuckDB"""
        if not tree_records: return 0

        rows = []
        for t in tree_records:
            tid = t.get("id") or t.get("tree_id")
            poly = t.get("polygon") or t.get("canopy_polygon") or []
            poly_str = json.dumps(poly) if poly else ""

            rows.append((
                tid, project_id, job_id,
                float(t.get("x", 0.0)), float(t.get("y", 0.0)),
                float(t.get("ground_z", 0.0)), float(t.get("top_z", 0.0)),
                float(t.get("height_m", 0.0)), float(t.get("canopy_diameter_m", 0.0)),
                float(t.get("crown_area_sqm", 0.0)), float(t.get("dbh_cm", 0.0)),
                t.get("dbh_status", "Estimated"),
                float(t.get("agb_kg", 0.0)), float(t.get("bgb_kg", 0.0)),
                float(t.get("total_biomass_kg", t.get("biomass_kg", 0.0))),
                float(t.get("carbon_stock_kg", 0.0)), float(t.get("co2_equivalent_kg", 0.0)),
                float(t.get("confidence", 0.90)), t.get("status", "Valid"),
                t.get("species", "Mixed Forest"), poly_str, t.get("tile_id", "")
            ))

        with self._lock:
            # Delete existing records for this project if refreshing
            self.con.execute("DELETE FROM trees WHERE project_id = ? AND job_id = ?", [project_id, job_id])
            self.con.executemany("""
            INSERT INTO trees (
                tree_id, project_id, job_id, x, y, ground_z, top_z,
                height_m, canopy_diameter_m, crown_area_sqm, dbh_cm, dbh_status,
                agb_kg, bgb_kg, total_biomass_kg, carbon_stock_kg, co2_equivalent_kg,
                confidence, status, species, polygon_json, tile_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, rows)
        return len(rows)

    def query_tree_inventory(self, project_id=None, search=None, sort_col="height_m", sort_dir="DESC",
                             min_h=None, max_h=None, limit=100, offset=0):
        """
        Fast paginated, searchable, sorted analytical query for the Tree Inventory Table.
        """
        where_clauses = []
        params = []

        if project_id:
            where_clauses.append("project_id = ?")
            params.append(project_id)
        if search:
            where_clauses.append("(tree_id LIKE ? OR species LIKE ? OR status LIKE ?)")
            s_param = f"%{search}%"
            params.extend([s_param, s_param, s_param])
        if min_h is not None:
            where_clauses.append("height_m >= ?")
            params.append(float(min_h))
        if max_h is not None:
            where_clauses.append("height_m <= ?")
            params.append(float(max_h))

        where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

        # Validate sort column against SQL injection
        allowed_sorts = {
            "tree_id": "tree_id", "height_m": "height_m", "canopy_diameter_m": "canopy_diameter_m",
            "crown_area_sqm": "crown_area_sqm", "dbh_cm": "dbh_cm", "total_biomass_kg": "total_biomass_kg",
            "confidence": "confidence", "status": "status"
        }
        sort_field = allowed_sorts.get(sort_col, "height_m")
        direction = "ASC" if str(sort_dir).upper() == "ASC" else "DESC"

        # Count total matches
        count_sql = f"SELECT count(*) FROM trees {where_sql}"
        data_sql = f"""
            SELECT tree_id, x, y, ground_z, top_z, height_m, canopy_diameter_m,
                   crown_area_sqm, dbh_cm, dbh_status, agb_kg, bgb_kg, total_biomass_kg,
                   carbon_stock_kg, co2_equivalent_kg, confidence, status, species, tile_id
            FROM trees
            {where_sql}
            ORDER BY {sort_field} {direction}
            LIMIT ? OFFSET ?
        """
        data_params = list(params) + [limit, offset]

        with self._lock:
            total_records = self.con.execute(count_sql, params).fetchone()[0]
            rows = self.con.execute(data_sql, data_params).fetchall()
            cols = [c[0] for c in self.con.description]

        results = [dict(zip(cols, r)) for r in rows]
        return {
            "total": total_records,
            "limit": limit,
            "offset": offset,
            "rows": results
        }

    def get_project_analytics(self, project_id=None):
        """
        Computes high-level scientific aggregates, biomass summaries,
        and statistical distribution histograms using DuckDB SQL.
        """
        where = "WHERE project_id = ?" if project_id else ""
        params = [project_id] if project_id else []

        summary_sql = f"""
            SELECT 
                count(*) AS total_trees,
                coalesce(round(avg(height_m), 2), 0.0) AS avg_height_m,
                coalesce(round(min(height_m), 2), 0.0) AS min_height_m,
                coalesce(round(max(height_m), 2), 0.0) AS max_height_m,
                coalesce(round(avg(canopy_diameter_m), 2), 0.0) AS avg_canopy_diameter_m,
                coalesce(round(min(canopy_diameter_m), 2), 0.0) AS min_canopy_diameter_m,
                coalesce(round(max(canopy_diameter_m), 2), 0.0) AS max_canopy_diameter_m,
                coalesce(round(sum(crown_area_sqm), 1), 0.0) AS total_canopy_area_sqm,
                coalesce(round(avg(dbh_cm), 1), 0.0) AS avg_dbh_cm,
                coalesce(round(sum(agb_kg) / 1000.0, 2), 0.0) AS total_agb_tonnes,
                coalesce(round(sum(bgb_kg) / 1000.0, 2), 0.0) AS total_bgb_tonnes,
                coalesce(round(sum(total_biomass_kg) / 1000.0, 2), 0.0) AS total_biomass_tonnes,
                coalesce(round(sum(carbon_stock_kg) / 1000.0, 2), 0.0) AS total_carbon_tonnes,
                coalesce(round(sum(co2_equivalent_kg) / 1000.0, 2), 0.0) AS total_co2_tonnes,
                coalesce(round(avg(confidence), 2), 0.95) AS avg_confidence,
                count(CASE WHEN status = 'Valid' THEN 1 END) AS valid_trees,
                count(CASE WHEN status = 'Uncertain' THEN 1 END) AS uncertain_trees,
                count(CASE WHEN status = 'Corrected' THEN 1 END) AS corrected_trees
            FROM trees
            {where}
        """

        h_hist_sql = f"""
            SELECT floor(height_m / 2.0) * 2.0 AS bin_start, count(*) AS count
            FROM trees {where}
            GROUP BY 1 ORDER BY 1
        """

        d_hist_sql = f"""
            SELECT floor(canopy_diameter_m / 1.0) AS bin_start, count(*) AS count
            FROM trees {where}
            GROUP BY 1 ORDER BY 1
        """

        with self._lock:
            row = self.con.execute(summary_sql, params).fetchone()
            cols = [c[0] for c in self.con.description]
            summary = dict(zip(cols, row)) if row else {}

            h_bins = self.con.execute(h_hist_sql, params).fetchall()
            d_bins = self.con.execute(d_hist_sql, params).fetchall()

        return {
            "summary": summary,
            "height_histogram": [{"bin": b[0], "count": b[1]} for b in h_bins],
            "canopy_histogram": [{"bin": b[0], "count": b[1]} for b in d_bins]
        }
        row = self.con.execute(summary_sql, params).fetchone()
        cols = [c[0] for c in self.con.description]
        summary = dict(zip(cols, row))

        # Height Distribution Histogram (2-meter bins)
        h_hist_sql = f"""
            SELECT floor(height_m / 2.0) * 2 AS bin_start, count(*) AS count
            FROM trees
            {where}
            GROUP BY 1
            ORDER BY 1
        """
        h_bins = [{"bin": f"{int(r[0])}-{int(r[0]+2)}m", "count": r[1]} for r in self.con.execute(h_hist_sql, params).fetchall()]

        # Canopy Diameter Distribution Histogram (1-meter bins)
        d_hist_sql = f"""
            SELECT floor(canopy_diameter_m) AS bin_start, count(*) AS count
            FROM trees
            {where}
            GROUP BY 1
            ORDER BY 1
        """
        d_bins = [{"bin": f"{int(r[0])}-{int(r[0]+1)}m", "count": r[1]} for r in self.con.execute(d_hist_sql, params).fetchall()]

        return {
            "summary": summary,
            "height_distribution": h_bins,
            "canopy_distribution": d_bins
        }

    # -------------------------------------------------------------------------
    # Idempotent Job Execution & Lock Storage
    # -------------------------------------------------------------------------
    def get_job_by_idempotency_key(self, idempotency_key):
        with self._lock:
            res = self.con.execute("SELECT * FROM jobs WHERE idempotency_key = ?", [idempotency_key]).fetchone()
            if not res: return None
            cols = [c[0] for c in self.con.description]
            return dict(zip(cols, res))

    def create_job(self, job_id, project_id, idempotency_key, action_type):
        with self._lock:
            self.con.execute("""
            INSERT INTO jobs (
                job_id, project_id, idempotency_key, action_type, status,
                progress_pct, step_index, step_name, start_time
            ) VALUES (?, ?, ?, ?, 'pending', 0, 0, 'Queued', ?)
        """, [job_id, project_id, idempotency_key, action_type, time.time()])

    def update_job_status(self, job_id, status, progress_pct=None, step_index=None,
                          step_name=None, pts_proc=None, pts_tot=None, trees_cnt=None,
                          summary_json=None, error=None):
        updates = ["status = ?"]
        params = [status]
        if progress_pct is not None:
            updates.append("progress_pct = ?"); params.append(int(progress_pct))
        if step_index is not None:
            updates.append("step_index = ?"); params.append(int(step_index))
        if step_name is not None:
            updates.append("step_name = ?"); params.append(str(step_name))
        if pts_proc is not None:
            updates.append("points_processed = ?"); params.append(int(pts_proc))
        if pts_tot is not None:
            updates.append("points_total = ?"); params.append(int(pts_tot))
        if trees_cnt is not None:
            updates.append("trees_detected = ?"); params.append(int(trees_cnt))
        if summary_json is not None:
            updates.append("summary_json = ?"); params.append(summary_json if isinstance(summary_json, str) else json.dumps(summary_json))
        if error is not None:
            updates.append("error = ?"); params.append(str(error))
        if status in ["completed", "failed"]:
            updates.append("completed_time = ?"); params.append(time.time())

        params.append(job_id)
        sql = f"UPDATE jobs SET {', '.join(updates)} WHERE job_id = ?"
        with self._lock:
            self.con.execute(sql, params)

    def close(self):
        try:
            self.con.close()
        except Exception:
            pass

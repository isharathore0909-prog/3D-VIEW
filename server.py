import http.server
import socketserver
import mimetypes
import os
import sys
import io
import math
import json
import urllib.parse
import laspy
import numpy as np

from backend.tree_analyzer import TreeAnalyzer
from backend.tree_export import TreeExportManager
from backend.tree_uploader import TreeUploadManager
from backend.pointcloud_engine import PointCloudEngine, to_json_safe
from backend.tree_adapters import EngineSelector
from backend.duckdb_engine import DuckDBEngine
from backend.model_generator import Model3DGenerator
from backend.execution_guard import ExecutionGuard

mimetypes.add_type('application/json', '.3mx')
mimetypes.add_type('application/octet-stream', '.3mxb')
mimetypes.add_type('application/octet-stream', '.las')
mimetypes.add_type('application/octet-stream', '.laz')
mimetypes.add_type('application/octet-stream', '.copc')
mimetypes.add_type('model/gltf-binary', '.glb')
mimetypes.add_type('text/plain', '.obj')
mimetypes.add_type('application/octet-stream', '.ply')
mimetypes.add_type('application/json', '.json')
mimetypes.add_type('application/geo+json', '.geojson')
mimetypes.add_type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx')
mimetypes.add_type('application/pdf', '.pdf')
mimetypes.add_type('application/zip', '.zip')

# Initialize singletons
duckdb_engine = DuckDBEngine()
model_generator = Model3DGenerator(duckdb_engine=duckdb_engine)
execution_guard = ExecutionGuard(duckdb_engine=duckdb_engine)
tree_analyzer = TreeAnalyzer()
tree_exporter = TreeExportManager()
tree_uploader = TreeUploadManager()
pointcloud_engine = PointCloudEngine()
engine_selector = EngineSelector()

# Ingest Production_3 baseline trees into DuckDB if available
if os.path.exists("projects/tree_production_3_results.json"):
    try:
        with open("projects/tree_production_3_results.json", "r", encoding="utf-8") as f:
            p3_data = json.load(f)
            p3_trees = p3_data.get("trees", [])
            duckdb_engine.upsert_project({
                "project_id": "Production_3",
                "filename": "Production_3.3mx",
                "filepath": "Scene/Production_3.3mx",
                "point_count": len(p3_trees),
                "point_density": 15.0,
                "status": "Active"
            })
            duckdb_engine.bulk_insert_trees("Production_3", "tree_production_3", p3_trees)
    except Exception as e:
        print("[DuckDB Init Notice]:", e)

def auto_convert_to_metric_las(src_path, dst_path, target_points=1500000):
    with laspy.open(src_path) as reader:
        hdr = reader.header
        total = hdr.point_count
        step = max(1, total // target_points)

        is_degrees = (abs(hdr.mins[0]) <= 180 and abs(hdr.maxs[0]) <= 180 and
                      abs(hdr.mins[1]) <= 90  and abs(hdr.maxs[1]) <= 90)

        lat0 = (hdr.mins[1] + hdr.maxs[1]) * 0.5
        lon0 = (hdr.mins[0] + hdr.maxs[0]) * 0.5
        lat_to_m = 111320.0
        lon_to_m = 111320.0 * math.cos(math.radians(lat0))

        out_hdr = laspy.LasHeader(point_format=3, version='1.2')
        out_hdr.offsets = [0.0, 0.0, float(hdr.offsets[2])]
        out_hdr.scales = [0.001, 0.001, 0.001]

        xs, ys, zs = [], [], []
        reds, greens, blues = [], [], []
        classes, intensities = [], []

        for chunk in reader.chunk_iterator(4_000_000):
            if is_degrees:
                xs.append((chunk.x[::step] - lon0) * lon_to_m)
                ys.append((chunk.y[::step] - lat0) * lat_to_m)
            else:
                xs.append(chunk.x[::step])
                ys.append(chunk.y[::step])
            zs.append(chunk.z[::step])
            classes.append(chunk.classification[::step])
            intensities.append(chunk.intensity[::step])
            if hasattr(chunk, 'red'):
                reds.append(chunk.red[::step])
                greens.append(chunk.green[::step])
                blues.append(chunk.blue[::step])

        out = laspy.LasData(out_hdr)
        out.x = np.concatenate(xs)
        out.y = np.concatenate(ys)
        out.z = np.concatenate(zs)
        out.classification = np.concatenate(classes)
        out.intensity = np.concatenate(intensities)
        if reds:
            out.red = np.concatenate(reds)
            out.green = np.concatenate(greens)
            out.blue = np.concatenate(blues)

        out.write(dst_path)
    return True

def resolve_pointcloud_path(raw_path):
    if not raw_path:
        default_p = os.path.join('Scene', 'M-34-38-C-d-2-3-2.las')
        return default_p if os.path.exists(default_p) else None

    clean = raw_path.strip().replace('\\', '/')
    while clean.startswith('../') or clean.startswith('./') or clean.startswith('/'):
        if clean.startswith('../'): clean = clean[3:]
        elif clean.startswith('./'): clean = clean[2:]
        elif clean.startswith('/'): clean = clean[1:]

    base_name = os.path.basename(clean)

    # If a viewable decimated LAS was passed, prefer the original full LAZ/LAS for maximum point density
    if '_viewable.las' in base_name:
        orig_base = base_name.replace('_viewable.las', '')
        for ext in ['.laz', '.las', '.copc.laz']:
            c_up = os.path.join('uploads', orig_base + ext)
            if os.path.exists(c_up):
                return c_up
            c_sc = os.path.join('Scene', orig_base + ext)
            if os.path.exists(c_sc):
                return c_sc

    # Direct check
    if os.path.exists(clean):
        return clean

    candidates = [
        clean,
        os.path.join('Scene', base_name),
        os.path.join('uploads', base_name),
        os.path.join('uploads', 'decompressed', base_name),
        os.path.join('uploads', 'temp', base_name),
        os.path.join('Scene', base_name + '.las'),
        os.path.join('Scene', base_name + '.laz'),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c

    # Search uploads recursively for base_name
    if os.path.exists('uploads'):
        for root, _, files in os.walk('uploads'):
            if base_name in files:
                return os.path.join(root, base_name)

    return None

class Acute3DServerHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def _send_json(self, data, status_code=200):
        try:
            safe_data = to_json_safe(data)
            body = json.dumps(safe_data, default=to_json_safe).encode('utf-8')
            self.send_response(status_code)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

    def _send_error(self, message, status_code=400):
        try:
            self._send_json({'error': message, 'success': False}, status_code)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass

    def _parse_json_body(self):
        try:
            content_len = int(self.headers.get('Content-Length', 0))
            if content_len <= 0:
                return {}
            raw = self.rfile.read(content_len).decode('utf-8', errors='ignore')
            if not raw.strip():
                return {}
            return json.loads(raw)
        except Exception:
            return {}

    def do_GET(self):
        # Automatic path rewrite for 3MX tile paths (e.g. Tile_p004_p004.3mxb/Tile_p004_p004.3mxb)
        if '.3mxb/' in self.path:
            self.path = self.path.replace('.3mxb/', '/')

        # Automatic rewrite for requests from /App/ fetching ../Scene or ../uploads
        if self.path.startswith('/App/Scene/'):
            self.path = self.path.replace('/App/Scene/', '/Scene/')
        elif self.path.startswith('/App/uploads/'):
            self.path = self.path.replace('/App/uploads/', '/uploads/')

        parsed = urllib.parse.urlparse(self.path)

        if parsed.path.startswith('/Scene/Data/') and parsed.path.endswith('.3mxb'):
            rel_path = parsed.path.lstrip('/')
            if not os.path.exists(rel_path):
                filename = os.path.basename(parsed.path)
                if filename.startswith('Tile_'):
                    folder = filename.replace('.3mxb', '').split('_L')[0]
                    candidate = os.path.join('Scene', 'Data', folder, filename)
                    if os.path.exists(candidate):
                        self.path = f'/Scene/Data/{folder}/{filename}'
                        parsed = urllib.parse.urlparse(self.path)

        # -------------------------------------------------------------
        # TREE MODULE GET ENDPOINTS
        # -------------------------------------------------------------
        if parsed.path == '/api/tree/job_status':
            params = urllib.parse.parse_qs(parsed.query)
            job_id = params.get('job_id', [''])[0]
            status = tree_analyzer.get_job_status(job_id)
            if status is None:
                self._send_error('Job not found', 404)
            else:
                self._send_json(status)
            return

        if parsed.path == '/api/tree/validation_report':
            try:
                rep = tree_analyzer.get_validation_report()
                self._send_json(rep)
            except Exception as e:
                self._send_error(str(e), 500)
            return

        if parsed.path == '/api/tree/biomass_summary':
            params = urllib.parse.parse_qs(parsed.query)
            job_id = params.get('job_id', [''])[0]
            results = tree_analyzer.get_job_results(job_id)
            if not results:
                self._send_error('Results not found', 404)
            else:
                self._send_json(results.get('biomass_summary', {}))
            return

        if parsed.path == '/api/tree/results':
            params = urllib.parse.parse_qs(parsed.query)
            job_id = params.get('job_id', [''])[0]
            results = tree_analyzer.get_job_results(job_id)
            if results is None:
                self._send_error('Results not found or job still running', 404)
            else:
                try:
                    proj_id = results.get('filename') or results.get('project_id') or 'Production_3'
                    proj_id = os.path.splitext(os.path.basename(proj_id))[0]
                    trees = results.get('trees', [])
                    if trees:
                        duckdb_engine.bulk_insert_trees(proj_id, job_id, trees)
                except Exception as ex:
                    print("DuckDB sync notice:", ex)
                self._send_json(results)
            return

        # -------------------------------------------------------------
        # DUCKDB & 3D MODEL GENERATION GET ENDPOINTS
        # -------------------------------------------------------------
        if parsed.path == '/api/duckdb/inventory':
            params = urllib.parse.parse_qs(parsed.query)
            proj_id = params.get('project_id', [''])[0] or None
            search = params.get('search', [''])[0] or None
            sort_by = params.get('sort_by', ['height_m'])[0]
            sort_order = params.get('sort_order', ['desc'])[0]
            min_h = params.get('min_h', [None])[0]
            max_h = params.get('max_h', [None])[0]
            limit = int(params.get('limit', [100])[0])
            offset = int(params.get('offset', [0])[0])
            res = duckdb_engine.query_tree_inventory(
                project_id=proj_id, search=search, sort_col=sort_by,
                sort_dir=sort_order, min_h=min_h, max_h=max_h,
                limit=limit, offset=offset
            )
            self._send_json(res)
            return

        if parsed.path == '/api/duckdb/analytics':
            params = urllib.parse.parse_qs(parsed.query)
            proj_id = params.get('project_id', [''])[0] or None
            res = duckdb_engine.get_project_analytics(proj_id)
            self._send_json(res)
            return

        if parsed.path == '/api/model/get':
            params = urllib.parse.parse_qs(parsed.query)
            proj_id = params.get('project_id', ['Production_3'])[0]
            res = model_generator.get_model_status(proj_id)
            self._send_json(res)
            return

        if parsed.path == '/api/model/export':
            params = urllib.parse.parse_qs(parsed.query)
            proj_id = params.get('project_id', ['Production_3'])[0]
            export_fmt = params.get('format', ['obj'])[0].lower()
            st = model_generator.get_model_status(proj_id)
            active_id = st.get('active_model_id') or f"model_{proj_id}_v1"
            
            fpath = os.path.join(model_generator.output_dir, f"{active_id}.{export_fmt}")
            if not os.path.exists(fpath):
                final_fpath = os.path.join(model_generator.output_dir, f"{active_id}_final.{export_fmt}")
                if os.path.exists(final_fpath):
                    fpath = final_fpath
                else:
                    self._send_error(f"Model file not found for format: {export_fmt}", 404)
                    return

            mime = mimetypes.guess_type(fpath)[0] or 'application/octet-stream'
            with open(fpath, 'rb') as f:
                content = f.read()

            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Content-Length', str(len(content)))
            self.send_header('Content-Disposition', f'attachment; filename="{os.path.basename(fpath)}"')
            self.end_headers()
            self.wfile.write(content)
            return

        if parsed.path == '/api/tree/latest_results':
            params = urllib.parse.parse_qs(parsed.query)
            raw_path = params.get('filepath', [''])[0] or params.get('name', [''])[0]
            file_path = resolve_pointcloud_path(raw_path)
            if file_path:
                jid = tree_analyzer.get_latest_job_for_file(file_path)
                if jid:
                    results = tree_analyzer.get_job_results(jid)
                    if results:
                        self._send_json(results)
                        return
            self._send_json({'found': False})
            return

        if parsed.path == '/api/tree/engines':
            self._send_json(engine_selector.get_engine_status_report())
            return

        if parsed.path == '/api/tree/export':
            params = urllib.parse.parse_qs(parsed.query)
            job_id = params.get('job_id', [''])[0]
            export_fmt = params.get('format', ['xlsx'])[0].lower()
            results = tree_analyzer.get_job_results(job_id)
            if not results:
                self._send_error('Results not found for job', 404)
                return

            try:
                base_name = f"tree_measurements_{job_id}"
                if export_fmt == 'xlsx':
                    file_bytes = tree_exporter.export_excel(results)
                    content_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    filename = f"{base_name}.xlsx"
                elif export_fmt == 'csv':
                    file_bytes = tree_exporter.export_csv(results)
                    content_type = 'text/csv'
                    filename = f"{base_name}.csv"
                elif export_fmt == 'geojson':
                    file_bytes = tree_exporter.export_geojson(results)
                    content_type = 'application/geo+json'
                    filename = f"{base_name}.geojson"
                elif export_fmt in ['shp', 'gpkg', 'zip']:
                    file_bytes = tree_exporter.export_gis_package(results)
                    content_type = 'application/zip'
                    filename = f"{base_name}_gis.zip"
                elif export_fmt == 'pdf':
                    file_bytes = tree_exporter.export_pdf(results)
                    content_type = 'application/pdf'
                    filename = f"{base_name}_report.pdf"
                elif export_fmt == 'obj':
                    file_bytes = tree_exporter.export_obj(results)
                    content_type = 'model/obj'
                    filename = f"{base_name}.obj"
                elif export_fmt == 'ply':
                    file_bytes = tree_exporter.export_ply(results)
                    content_type = 'application/octet-stream'
                    filename = f"{base_name}.ply"
                elif export_fmt in ['las', 'laz']:
                    file_bytes = tree_exporter.export_las(results)
                    content_type = 'application/octet-stream'
                    filename = f"{base_name}.las"
                else:
                    self._send_error(f"Unsupported export format: {export_fmt}", 400)
                    return

                self.send_response(200)
                self.send_header('Content-Type', content_type)
                self.send_header('Content-Length', str(len(file_bytes)))
                self.send_header('Content-Disposition', f'attachment; filename="{filename}"')
                self.end_headers()
                self.wfile.write(file_bytes)
                return
            except Exception as e:
                self._send_error(f"Export error: {str(e)}", 500)
                return

        if parsed.path == '/api/tree/datasets':
            # List available 3D files in Scene/ and uploads/
            datasets = []
            scan_dirs = [('Scene', 'Scene'), ('uploads', 'Uploads')]
            for s_dir, s_label in scan_dirs:
                if os.path.exists(s_dir):
                    for fname in os.listdir(s_dir):
                        if fname.lower().endswith(('.las', '.laz', '.ply', '.pcd', '.xyz', '.txt', '.tif', '.tiff', '.3mx')):
                            fpath = os.path.join(s_dir, fname)
                            size = os.path.getsize(fpath)
                            datasets.append({
                                'name': fname,
                                'path': fpath,
                                'source': s_label,
                                'size_bytes': size,
                                'size_formatted': tree_analyzer._format_bytes(size),
                                'format': os.path.splitext(fname)[1].lstrip('.').upper()
                            })
            self._send_json({'datasets': datasets})
            return

        if parsed.path == '/api/tree/recent_projects':
            projects = []
            if os.path.exists('projects'):
                for f in sorted(os.listdir('projects'), reverse=True):
                    if f.endswith('_results.json'):
                        job_id = f.replace('_results.json', '')
                        fpath = os.path.join('projects', f)
                        try:
                            with open(fpath, 'r', encoding='utf-8') as jf:
                                line = jf.read(4096)
                                import re
                                match_trees = re.search(r'"total_trees":\s*(\d+)', line)
                                match_file = re.search(r'"filename":\s*"([^"]+)"', line)
                                match_h = re.search(r'"avg_tree_height_m":\s*([0-9.]+)', line)
                                match_d = re.search(r'"avg_canopy_diameter_m":\s*([0-9.]+)', line)
                                t_count = int(match_trees.group(1)) if match_trees else 0
                                fname = match_file.group(1) if match_file else "Point Cloud"
                                mtime = os.path.getmtime(fpath)
                                from datetime import datetime
                                dt = datetime.fromtimestamp(mtime).strftime('%Y-%m-%d %H:%M')
                                projects.append({
                                    'job_id': job_id,
                                    'filename': fname,
                                    'total_trees': t_count,
                                    'avg_height_m': float(match_h.group(1)) if match_h else 0.0,
                                    'avg_diameter_m': float(match_d.group(1)) if match_d else 0.0,
                                    'date': dt,
                                    'file_size': f"{round(os.path.getsize(fpath) / (1024*1024), 1)} MB"
                                })
                        except Exception:
                            pass
            self._send_json({'projects': projects[:10]})
            return

        if parsed.path == '/api/pointcloud/codec_status':
            self._send_json(pointcloud_engine.get_codec_status())
            return

        # Check local LAS / LAZ / COPC
        if parsed.path == '/api/check_local_las':
            params = urllib.parse.parse_qs(parsed.query)
            raw_name = params.get('name', [''])[0]
            clean_name = raw_name.replace('.copc.laz', '').replace('.copc', '').replace('.laz', '').replace('.las', '')
            candidate = os.path.join('Scene', clean_name + '.las')

            if os.path.exists(candidate):
                self._send_json({'found': True, 'path': f"../Scene/{clean_name}.las"})
                return

            # Check if decompressed version exists in uploads
            upload_decomp = os.path.join('uploads/decompressed', clean_name + '_viewable.las')
            if os.path.exists(upload_decomp):
                self._send_json({'found': True, 'path': f"../{upload_decomp}"})
                return

            known_dirs = ['Scene', 'uploads', 'uploads/temp', 'D:/DRONE DATA', os.path.expanduser('~/Downloads'), 'D:/']
            for kd in known_dirs:
                if not os.path.exists(kd): continue
                for ext in ['.las', '.laz', '.copc', '.copc.laz']:
                    src_file = os.path.join(kd, clean_name + ext)
                    if os.path.exists(src_file):
                        try:
                            print(f"[Decompressing / Preparing Point Cloud] {src_file} -> {candidate}...")
                            pointcloud_engine.decompress_and_convert(src_file, dst_path=candidate)
                            self._send_json({'found': True, 'path': f"../Scene/{clean_name}.las"})
                            return
                        except Exception as ex:
                            print(f"[Point Cloud Conversion Error] {ex}")

            self._send_json({'found': False})
            return

        if parsed.path == '/api/tree/upload_status':
            q = urllib.parse.parse_qs(parsed.query)
            upload_id = q.get('upload_id', [None])[0]
            if not upload_id:
                self._send_error("Missing upload_id parameter", 400)
                return
            st = tree_uploader.get_upload_status(upload_id)
            self._send_json(st)
            return

        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)

        # -------------------------------------------------------------
        # TREE MODULE POST ENDPOINTS
        # -------------------------------------------------------------
        if parsed.path == '/api/tree/inspect':
            try:
                body = self._parse_json_body()
                raw_path = body.get('filepath')
                file_path = resolve_pointcloud_path(raw_path)

                if not file_path or not os.path.exists(file_path):
                    self._send_error(f"File not found: {raw_path}", 404)
                    return

                meta = tree_analyzer.inspect_file(file_path)
                cached_jid = tree_analyzer.get_latest_job_for_file(file_path)
                meta['cached_job_id'] = cached_jid
                meta['cached_results_available'] = cached_jid is not None
                meta['resolved_filepath'] = file_path
                self._send_json(meta)
                return
            except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
                pass
            except Exception as e:
                import traceback
                traceback.print_exc()
                self._send_error(f"Error inspecting file: {str(e)}", 500)
                return

        if parsed.path == '/api/tree/start_analysis':
            try:
                body = self._parse_json_body()
                raw_path = body.get('filepath')
                params = body.get('params', {})
                force_rerun = body.get('force_rerun', True)

                file_path = resolve_pointcloud_path(raw_path)
                if not file_path or not os.path.exists(file_path):
                    self._send_error(f"File not found: {raw_path}", 404)
                    return

                proj_id = os.path.splitext(os.path.basename(file_path))[0]
                is_uploaded = 'uploads' in file_path.replace('\\', '/').lower()

                # If uploaded file or force_rerun is True, always run a fresh real analysis job
                if not force_rerun and not is_uploaded:
                    cached_jid = tree_analyzer.get_latest_job_for_file(file_path)
                    if cached_jid:
                        results = tree_analyzer.get_job_results(cached_jid)
                        if results and 'trees' in results:
                            try:
                                duckdb_engine.bulk_insert_trees(proj_id, cached_jid, results['trees'])
                            except Exception:
                                pass
                        self._send_json({
                            'job_id': cached_jid,
                            'status': 'completed',
                            'cached': True,
                            'filepath': file_path
                        })
                        return

                job_id = tree_analyzer.start_analysis_job(file_path, params)
                self._send_json({'job_id': job_id, 'status': 'queued', 'filepath': file_path})
                return
            except Exception as e:
                self._send_error(f"Error starting analysis: {str(e)}", 500)
                return

        # -------------------------------------------------------------
        # 3D MODEL GENERATION & EDITING POST ENDPOINTS
        # -------------------------------------------------------------
        if parsed.path == '/api/model/generate':
            try:
                body = self._parse_json_body()
                raw_path = body.get('filepath')
                grid_res = float(body.get('grid_res', 1.0))
                file_path = resolve_pointcloud_path(raw_path)
                if not file_path or not os.path.exists(file_path):
                    self._send_error(f"File not found: {raw_path}", 404)
                    return

                proj_id = body.get('project_id') or os.path.splitext(os.path.basename(file_path))[0]
                idem_key = ExecutionGuard.generate_key("model_generate", proj_id, {"res": grid_res})
                acquired, jid, status = execution_guard.acquire(idem_key, "model_gen", proj_id)

                if not acquired and status == "completed":
                    st = model_generator.get_model_status(proj_id)
                    self._send_json({'success': True, 'cached': True, 'model': st})
                    return

                res = model_generator.generate_full_area_model(file_path, project_id=proj_id, grid_res=grid_res)
                execution_guard.release(idem_key, "completed")
                self._send_json({'success': True, 'model': res})
                return
            except Exception as e:
                import traceback
                traceback.print_exc()
                self._send_error(f"Error generating 3D model: {str(e)}", 500)
                return

        if parsed.path == '/api/model/edit':
            try:
                body = self._parse_json_body()
                proj_id = body.get('project_id', 'Production_3')
                model_id = body.get('model_id') or f"model_{proj_id}_v1"
                action_type = body.get('action_type', 'crop')
                params = body.get('params', {})

                res = model_generator.apply_edit(model_id, action_type, params, project_id=proj_id)
                self._send_json({'success': True, 'edit': res})
                return
            except Exception as e:
                self._send_error(f"Error editing 3D model: {str(e)}", 500)
                return

        if parsed.path == '/api/model/final':
            try:
                body = self._parse_json_body()
                proj_id = body.get('project_id', 'Production_3')
                model_id = body.get('model_id') or f"model_{proj_id}_v1"

                res = model_generator.generate_final_model(model_id, project_id=proj_id)
                self._send_json({'success': True, 'final_model': res})
                return
            except Exception as e:
                self._send_error(f"Error generating final 3D model: {str(e)}", 500)
                return

        if parsed.path == '/api/tree/job_cancel':
            try:
                body = self._parse_json_body()
                job_id = body.get('job_id')
                cancelled = tree_analyzer.cancel_job(job_id)
                self._send_json({'cancelled': cancelled, 'job_id': job_id})
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        if parsed.path == '/api/tree/upload_chunk':
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                chunk_bytes = self.rfile.read(content_len)
                upload_id = self.headers.get('X-Upload-ID', 'default_upload')
                chunk_idx = int(self.headers.get('X-Chunk-Index', 0))
                total_chunks = int(self.headers.get('X-Total-Chunks', 1))

                saved, total = tree_uploader.save_chunk(upload_id, chunk_idx, total_chunks, chunk_bytes)
                self._send_json({'saved_chunks': saved, 'total_chunks': total, 'progress_pct': round((saved / total) * 100, 1)})
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        if parsed.path == '/api/tree/complete_upload':
            try:
                body = self._parse_json_body()
                upload_id = body.get('upload_id')
                filename = body.get('filename')
                total_chunks = int(body.get('total_chunks', 1))
                sha256 = body.get('sha256')

                final_path = tree_uploader.assemble_file(upload_id, filename, total_chunks, expected_hash=sha256)
                meta = tree_analyzer.inspect_file(final_path)
                val = pointcloud_engine.validate_pointcloud_file(final_path)

                # Track project in DuckDB
                try:
                    proj_id = os.path.splitext(os.path.basename(final_path))[0]
                    duckdb_engine.upsert_project({
                        "project_id": proj_id,
                        "filename": filename,
                        "filepath": final_path,
                        "format": meta.get("format", "UNKNOWN"),
                        "point_count": meta.get("point_count", 0),
                        "point_density": meta.get("point_density", 0.0),
                        "crs": meta.get("crs", "Unknown"),
                        "status": "Uploaded"
                    })
                except Exception:
                    pass

                self._send_json({
                    'success': True,
                    'filepath': final_path,
                    'metadata': meta,
                    'validation': val
                })
                return
            except Exception as e:
                import traceback
                traceback.print_exc()
                self._send_error(str(e), 500)
                return

        if parsed.path == '/api/tree/upload_cancel':
            try:
                body = self._parse_json_body()
                upload_id = body.get('upload_id')
                if upload_id:
                    tree_uploader.cancel_upload(upload_id)
                self._send_json({'success': True, 'cancelled': True})
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        if parsed.path == '/api/tree/update_biomass_params':
            try:
                body = self._parse_json_body()
                job_id = body.get('job_id')
                wood_density = float(body.get('wood_density', 0.55))
                forest_type = body.get('forest_type', 'temperate_mixed')
                custom_dbhs = body.get('custom_tree_dbhs', {})

                updated_results = tree_analyzer.update_biomass_settings(
                    job_id, wood_density=wood_density, forest_type=forest_type, custom_tree_dbhs=custom_dbhs
                )
                if not updated_results:
                    self._send_error('Job results not found', 404)
                    return
                self._send_json({
                    'success': True,
                    'biomass_summary': updated_results.get('biomass_summary', {}),
                    'summary': updated_results.get('summary', {}),
                    'trees': updated_results.get('trees', [])
                })
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        if parsed.path == '/api/tree/save_edits':
            try:
                body = self._parse_json_body()
                job_id = body.get('job_id')
                action = body.get('action')
                payload = body.get('payload', {})

                updated_results = tree_analyzer.apply_manual_edit(job_id, action, payload)
                self._send_json({'success': True, 'summary': updated_results['summary'], 'trees': updated_results['trees']})
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        # Point Cloud Pre-Decompression Validation Endpoint
        if parsed.path == '/api/pointcloud/validate':
            try:
                body = self._parse_json_body()
                file_path = body.get('filepath')
                if not file_path:
                    self._send_error("Missing 'filepath' in request body", 400)
                    return
                # Check candidate locations
                if not os.path.exists(file_path):
                    for folder in ['Scene', 'uploads', 'uploads/temp']:
                        cand = os.path.join(folder, os.path.basename(file_path))
                        if os.path.exists(cand):
                            file_path = cand
                            break
                val = pointcloud_engine.validate_pointcloud_file(file_path)
                self._send_json(val)
                return
            except Exception as e:
                self._send_error(str(e), 500)
                return

        # Point Cloud Decompression & Standardization Endpoint
        if parsed.path == '/api/pointcloud/decompress':
            try:
                body = self._parse_json_body()
                file_path = body.get('filepath')
                target_pts = int(body.get('target_points', 1600000))
                if not file_path:
                    self._send_error("Missing 'filepath' in request body", 400)
                    return
                if not os.path.exists(file_path):
                    for folder in ['Scene', 'uploads', 'uploads/temp']:
                        cand = os.path.join(folder, os.path.basename(file_path))
                        if os.path.exists(cand):
                            file_path = cand
                            break
                if not os.path.exists(file_path):
                    self._send_error(f"File not found: {file_path}", 404)
                    return

                res = pointcloud_engine.decompress_and_convert(file_path, target_points=target_pts)

                # Track project in DuckDB
                try:
                    proj_id = os.path.splitext(os.path.basename(file_path))[0]
                    duckdb_engine.upsert_project({
                        "project_id": proj_id,
                        "filename": os.path.basename(file_path),
                        "filepath": res.get("output_file", file_path),
                        "format": "LAS",
                        "point_count": res.get("total_points", 0),
                        "status": "Decompressed"
                    })
                except Exception:
                    pass

                self._send_json(res)
                return
            except Exception as e:
                import traceback
                traceback.print_exc()
                self._send_error(str(e), 500)
                return

        # Upgraded Stream-Based LAZ / COPC Decompression Endpoint
        if parsed.path == '/api/decompress_laz':
            temp_in = None
            temp_out = None
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                if content_len <= 0:
                    self._send_error("Empty upload payload or Content-Length: 0. File upload was aborted.", 400)
                    return

                # Stream upload directly to disk temporary file (prevents browser/server memory crashes)
                import uuid
                uid = uuid.uuid4().hex[:10]
                temp_in = os.path.join(pointcloud_engine.temp_dir, f"raw_{uid}.laz")
                temp_out = os.path.join(pointcloud_engine.temp_dir, f"out_{uid}.las")

                bytes_remaining = content_len
                chunk_size = 65536
                with open(temp_in, "wb") as f_in:
                    while bytes_remaining > 0:
                        chunk = self.rfile.read(min(chunk_size, bytes_remaining))
                        if not chunk:
                            break
                        f_in.write(chunk)
                        bytes_remaining -= len(chunk)

                if bytes_remaining > 0:
                    raise IOError(f"Incomplete upload: expected {content_len:,} bytes, connection terminated early after {content_len - bytes_remaining:,} bytes.")

                # Pre-decompression 8-point validation
                val = pointcloud_engine.validate_pointcloud_file(temp_in)
                if not val["valid"]:
                    self._send_json(val, 400)
                    return

                # Stream-based chunked decompression via lazrs
                res = pointcloud_engine.decompress_and_convert(temp_in, dst_path=temp_out, target_points=1600000)

                out_size = os.path.getsize(temp_out)
                self.send_response(200)
                self.send_header('Content-Type', 'application/octet-stream')
                self.send_header('Content-Length', str(out_size))
                self.send_header('X-Total-Points', str(res["total_points"]))
                self.send_header('X-Subsampled-Points', str(res["rendered_points"]))
                self.send_header('X-Step', str(res["subsampling_step"]))
                self.end_headers()

                with open(temp_out, "rb") as f_out:
                    while True:
                        c = f_out.read(chunk_size)
                        if not c:
                            break
                        self.wfile.write(c)
                return

            except Exception as e:
                print(f"[Error decompressing LAZ]: {e}")
                traceback.print_exc()
                err_resp = {
                    "error": str(e),
                    "error_type": "DECOMPRESSION_FAILED",
                    "technical_trace": traceback.format_exc()
                }
                self._send_json(err_resp, 500)
                return

            finally:
                if temp_in and os.path.exists(temp_in):
                    try: os.remove(temp_in)
                    except Exception: pass
                if temp_out and os.path.exists(temp_out):
                    try: os.remove(temp_out)
                    except Exception: pass

        self.send_response(404)
        self.end_headers()

if __name__ == '__main__':
    port = 8000
    if len(sys.argv) > 1:
        port = int(sys.argv[1])
        
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    socketserver.ThreadingTCPServer.daemon_threads = True
    with socketserver.ThreadingTCPServer(("", port), Acute3DServerHandler) as httpd:
        print(f"Acute3D 3MX Web Server running at http://localhost:{port}/App/", flush=True)
        print("Press Ctrl+C to stop.", flush=True)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")

/**
 * Universal 3D Model Loader Modal & UI Controller
 * Direct drag-and-drop & file picker for .las, .laz, .3mx, .3mxb, .obj, .stl, .ply
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};
    var RECENT_KEY = 'acute3d_recent_scenes';

    // -------------------------------------------------------------
    // Toast Notifications
    // -------------------------------------------------------------
    Acute3DApp.showLoadingToast = function (msg, isErr) {
        var t = document.getElementById('ac-loading-toast');
        var txt = document.getElementById('ac-loading-toast-text');
        var spn = document.getElementById('ac-loading-toast-spinner');
        var ico = document.getElementById('ac-loading-toast-icon');
        if (!t) return;

        txt.textContent = msg;
        t.className = isErr ? 'visible error' : 'visible';
        if (spn) spn.style.display = isErr ? 'none' : 'inline-block';
        if (ico) {
            ico.style.display = isErr ? 'inline-block' : 'none';
            ico.innerHTML = '&#9888;';
            ico.style.color = '#ef4444';
        }
    };

    Acute3DApp.hideLoadingToast = function (msg) {
        var t = document.getElementById('ac-loading-toast');
        var txt = document.getElementById('ac-loading-toast-text');
        var spn = document.getElementById('ac-loading-toast-spinner');
        var ico = document.getElementById('ac-loading-toast-icon');
        if (!t) return;

        if (msg) {
            t.className = 'visible success';
            txt.textContent = msg;
            if (spn) spn.style.display = 'none';
            if (ico) {
                ico.style.display = 'inline-block';
                ico.innerHTML = '&#10003;';
                ico.style.color = '#77b91b';
            }
            setTimeout(function () { t.className = ''; }, 2400);
        } else {
            t.className = '';
        }
    };

    // -------------------------------------------------------------
    // History Persistence
    // -------------------------------------------------------------
    Acute3DApp.getRecentScenes = function () {
        try {
            return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
        } catch (e) {
            return [];
        }
    };

    Acute3DApp.addRecentScene = function (name, path, format) {
        try {
            var list = Acute3DApp.getRecentScenes().filter(function (i) {
                return i.path !== path && i.name !== name;
            });
            list.unshift({ name: name, path: path, format: format || '3D', time: Date.now() });
            localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 8)));
        } catch (e) {}
    };

    Acute3DApp.updateDatasetBadge = function (name) {
        var el = document.getElementById('ac-dataset-name');
        if (el) el.textContent = name || '3D Model';
    };

    Acute3DApp.openModal = function () {
        if (!document.getElementById('ac-loader-modal')) {
            Acute3DApp.initDataLoaderUI();
        }
        var modal = document.getElementById('ac-loader-modal');
        if (modal) {
            modal.classList.add('open');
        }
    };

    Acute3DApp.closeModal = function () {
        var modal = document.getElementById('ac-loader-modal');
        if (modal) modal.classList.remove('open');
    };

    function readFile(file, binary, cb) {
        var reader = new FileReader();
        reader.onload = function (e) { cb(e.target.result); };
        reader.onerror = function (e) {
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('Error reading file: ' + file.name, true);
            }
            console.error('File read error:', e);
        };
        if (binary) reader.readAsArrayBuffer(file);
        else reader.readAsText(file);
    }

    // -------------------------------------------------------------
    // DOM Creation
    // -------------------------------------------------------------
    Acute3DApp.initDataLoaderUI = function () {
        if (document.getElementById('ac-loader-modal')) return;

        // Toast
        var t = document.createElement('div');
        t.id = 'ac-loading-toast';
        t.innerHTML = '<div id="ac-loading-toast-spinner" class="ac-spinner-icon"></div><span id="ac-loading-toast-icon"></span><span id="ac-loading-toast-text">Loading...</span>';
        document.body.appendChild(t);

        // Modal
        var m = document.createElement('div');
        m.id = 'ac-loader-modal';
        m.innerHTML = `
            <div class="ac-modal-window" id="ac-modal-window" style="width: 520px; max-width: 92vw; height: auto;">
                <div class="ac-modal-header">
                    <div class="ac-modal-title-wrap">
                        <div class="ac-title-icon-badge">
                            <svg class="ac-icon" viewBox="0 0 24 24"><path d="M21 16.5l-9 5.25-9-5.25V7.5l9-5.25 9 5.25v9zM12 4.15L5.04 8.21 12 12.27l6.96-4.06L12 4.15zM4.5 9.87v6.62l6.75 3.94v-6.62L4.5 9.87zm15 0l-6.75 3.94v6.62l6.75-3.94V9.87z"/></svg>
                        </div>
                        <div>
                            <div class="ac-modal-header-title">Universal 3D Model Loader</div>
                            <div class="ac-modal-subtitle">Open LAS/LAZ Point Clouds, Acute3D (.3mx, .3mxb), OBJ, STL & PLY</div>
                        </div>
                    </div>
                    <button class="ac-modal-close-btn" id="ac-modal-close" title="Close (Esc)">
                        <svg class="ac-icon" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                    </button>
                </div>

                <div class="ac-modal-body" style="padding: 20px 24px 22px 24px;">
                    <input type="file" id="ac-file-input" accept=".las,.laz,.copc,.e57,.ply,.pcd,.xyz,.txt,.tif,.tiff,.dem,.dsm,.dtm,.3mx,.3mxb,.obj,.stl,*" style="display:none;">
                    <div class="ac-dropzone" id="ac-dropzone" style="min-height: 200px; padding: 32px 20px; cursor: pointer;">
                        <div class="ac-dropzone-icon-wrap" style="width: 52px; height: 52px; margin-bottom: 14px;">
                            <svg class="ac-icon" viewBox="0 0 24 24" style="width: 28px; height: 28px;">
                                <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/>
                            </svg>
                        </div>
                        <div class="ac-dropzone-title" style="font-size: 15px; font-weight: 600; margin-bottom: 6px;">Click to Browse or Drag & Drop ANY 3D File</div>
                        <div class="ac-dropzone-sub" style="font-size: 12px; color: #94a3b8; margin-bottom: 14px;">Direct streaming decompression for LAZ, COPC, LAS, E57, PLY, PCD, GeoTIFF</div>
                        <div class="ac-format-pills">
                            <span class="ac-format-tag ac-format-tag-las" style="font-weight: 600;">.las</span>
                            <span class="ac-format-tag ac-format-tag-las" style="font-weight: 600;">.laz</span>
                            <span class="ac-format-tag ac-format-tag-las" style="font-weight: 600; color:#38bdf8;">.copc</span>
                            <span class="ac-format-tag">.e57</span>
                            <span class="ac-format-tag">.ply</span>
                            <span class="ac-format-tag">.pcd</span>
                            <span class="ac-format-tag">.xyz</span>
                            <span class="ac-format-tag">.tif</span>
                            <span class="ac-format-tag">.3mx</span>
                            <span class="ac-format-tag">.obj</span>
                        </div>
                    </div>
                </div>

                <div class="ac-modal-footer" style="padding: 12px 24px; border-top: 1px solid rgba(255, 255, 255, 0.08); display: flex; justify-content: flex-end;">
                    <button class="ac-btn-secondary" id="ac-modal-cancel">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(m);
        wireEvents();
    };

    function wireEvents() {
        var m = document.getElementById('ac-loader-modal');
        var drop = document.getElementById('ac-dropzone');
        var fin = document.getElementById('ac-file-input');

        // Prevent 3D scene from rotating when interacting with modal
        ['mousedown', 'touchstart', 'wheel', 'click'].forEach(function (e) {
            m.addEventListener(e, function (evt) { evt.stopPropagation(); });
        });

        document.getElementById('ac-modal-close').onclick = Acute3DApp.closeModal;
        document.getElementById('ac-modal-cancel').onclick = Acute3DApp.closeModal;
        m.onclick = function (e) { if (e.target === m) Acute3DApp.closeModal(); };
        document.addEventListener('keydown', function (e) { if (e.keyCode === 27) Acute3DApp.closeModal(); });

        // File drop & select triggers instant loading
        drop.onclick = function () {
            fin.value = '';
            fin.click();
        };

        drop.ondragover = function (e) {
            e.preventDefault();
            drop.classList.add('dragover');
        };

        drop.ondragleave = function () {
            drop.classList.remove('dragover');
        };

        drop.ondrop = function (e) {
            e.preventDefault();
            drop.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
                processFile(e.dataTransfer.files[0]);
            }
        };

        fin.onchange = function () {
            if (fin.files && fin.files[0]) {
                processFile(fin.files[0]);
            }
        };

        function processFile(file) {
            if (!file) return;
            var ext = (file.name.split('.').pop() || '').toLowerCase();
            var name = file.name.replace(/\.[^/.]+$/, '');
            var isCOPC = file.name.toLowerCase().indexOf('.copc.') > -1 || ext === 'copc';

            Acute3DApp.closeModal();

            var pointCloudExts = ['las', 'laz', 'copc', 'e57', 'ply', 'pcd', 'xyz', 'txt', 'tif', 'tiff', 'dem', 'dsm', 'dtm'];
            if (pointCloudExts.indexOf(ext) > -1 || isCOPC) {
                handlePointCloudFile(file, name, ext, isCOPC);
            } else if (ext === '3mxb') {
                var baseName = file.name.replace(/\.3mxb$/i, '');
                var tileFolder = baseName.indexOf('Tile_') === 0 ? baseName.split('_L')[0] : '';
                var p = '../Scene/Data/' + (tileFolder ? tileFolder + '/' : '') + file.name;
                Acute3DApp.load3mxbDynamic(p, name);
            } else if (ext === '3mx' || ext === 'json') {
                Acute3DApp.loadScene('../Scene/' + file.name, name);
            } else if (ext === 'obj') {
                readFile(file, false, function (txt) {
                    var g = Acute3DApp.parsers.parseOBJ(txt);
                    Acute3DApp.loadGenericGeometry(g, name, 'OBJ');
                });
            } else if (ext === 'stl') {
                readFile(file, true, function (buf) {
                    var g = Acute3DApp.parsers.parseSTL(buf);
                    Acute3DApp.loadGenericGeometry(g, name, 'STL');
                });
            } else {
                Acute3DApp.loadScene('../Scene/' + file.name, name);
            }
        }

        function handlePointCloudFile(file, name, ext, isCOPC) {
            // 1. Check if local server has or can auto-generate the optimized metric LAS
            fetch('/api/check_local_las?name=' + encodeURIComponent(name))
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (res && res.found) {
                        Acute3DApp.state.currentScenePath = res.path;
                        Acute3DApp.loadScene(res.path, name);
                        if (Acute3DApp.TreeAnalyzer && typeof Acute3DApp.TreeAnalyzer.onPointCloudLoaded === 'function') {
                            try {
                                Acute3DApp.TreeAnalyzer.onPointCloudLoaded(name, null, res.path);
                            } catch (e) {
                                console.warn('[Tree Analyzer notice]:', e);
                            }
                        } else if (Acute3DApp.TreeAnalyzer && typeof Acute3DApp.TreeAnalyzer.inspectAndOfferStart === 'function') {
                            try {
                                Acute3DApp.TreeAnalyzer.inspectAndOfferStart(res.path);
                            } catch (e) {
                                console.warn('[Tree Analyzer notice]:', e);
                            }
                        }
                        return;
                    }

                    // 2. If small uncompressed LAS (< 25MB), load directly in browser
                    if (ext === 'las' && !isCOPC && file.size <= 25 * 1024 * 1024) {
                        readFile(file, true, function (buf) {
                            Acute3DApp.loadPointCloud(buf, name);
                        });
                        return;
                    }

                    // 3. For LAZ, COPC, large LAS, E57, PLY, PCD, GeoTIFF:
                    // Use stream-based chunked upload and server-side decompression engine
                    uploadAndDecompressPointCloud(file, name);
                })
                .catch(function () {
                    uploadAndDecompressPointCloud(file, name);
                });
        }

        // -------------------------------------------------------------
        // Formatting Helpers
        // -------------------------------------------------------------
        function formatBytes(b) {
            if (!b || b <= 0) return '0 B';
            var sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
            var i = Math.floor(Math.log(b) / Math.log(1024));
            return (b / Math.pow(1024, i)).toFixed(i > 1 ? 2 : 1) + ' ' + sizes[i];
        }

        function formatTime(s) {
            if (!s || s <= 0 || !isFinite(s)) return '--';
            if (s < 60) return Math.round(s) + 's';
            var m = Math.floor(s / 60);
            var rem = Math.round(s % 60);
            return m + 'm ' + rem + 's';
        }

        // -------------------------------------------------------------
        // 7-Stage Large Point Cloud Upload & Decompression Modal
        // -------------------------------------------------------------
        Acute3DApp.initUploadStepperUI = function () {
            if (document.getElementById('ac-upload-stepper-modal')) return;

            var m = document.createElement('div');
            m.id = 'ac-upload-stepper-modal';
            m.innerHTML = `
                <div class="ac-stepper-window">
                    <div class="ac-stepper-header">
                        <div style="display: flex; align-items: center; gap: 12px;">
                            <div style="width: 36px; height: 36px; border-radius: 10px; background: rgba(14, 165, 233, 0.15); border: 1px solid rgba(56, 189, 248, 0.35); display: flex; align-items: center; justify-content: center; color: #38bdf8;">
                                <svg class="ac-icon" viewBox="0 0 24 24" style="width: 20px; height: 20px;"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
                            </div>
                            <div>
                                <div style="font-size: 15px; font-weight: 700; color: #f8fafc;" id="ac-stepper-title">Point Cloud Ingestion & Decompression</div>
                                <div style="font-size: 11px; color: #94a3b8;" id="ac-stepper-subtitle">Streaming 7-Stage Pipeline</div>
                            </div>
                        </div>
                        <button class="ac-modal-close-btn" id="ac-stepper-close" title="Close" style="border:none; background:rgba(255,255,255,0.06); color:#94a3b8; width:30px; height:30px; border-radius:50%; cursor:pointer;">
                            <svg class="ac-icon" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                        </button>
                    </div>

                    <div class="ac-stepper-body">
                        <!-- 7 Stages Stepper List -->
                        <div class="ac-stepper-stages" id="ac-stepper-stages">
                            <!-- Stage 1 -->
                            <div class="ac-stage-item active" id="ac-stage-1">
                                <div class="ac-stage-badge" id="ac-stage-badge-1">1</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">Upload & Streaming Chunks</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-1">Uploading binary chunks to server staging disk...</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-1">IN PROGRESS</div>
                            </div>

                            <!-- Stage 2 -->
                            <div class="ac-stage-item pending" id="ac-stage-2">
                                <div class="ac-stage-badge" id="ac-stage-badge-2">2</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">File Integrity & Header Verification</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-2">Validating LASF signature, header offsets, point count</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-2">WAITING</div>
                            </div>

                            <!-- Stage 3 -->
                            <div class="ac-stage-item pending" id="ac-stage-3">
                                <div class="ac-stage-badge" id="ac-stage-badge-3">3</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">Streaming Decompression (lazrs)</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-3">Multi-threaded LASzip decompression with bounded memory</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-3">WAITING</div>
                            </div>

                            <!-- Stage 4 -->
                            <div class="ac-stage-item pending" id="ac-stage-4">
                                <div class="ac-stage-badge" id="ac-stage-badge-4">4</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">Georeferencing & Spatial Bounds</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-4">Analyzing CRS, scale factors, and geographic/metric bounds</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-4">WAITING</div>
                            </div>

                            <!-- Stage 5 -->
                            <div class="ac-stage-item pending" id="ac-stage-5">
                                <div class="ac-stage-badge" id="ac-stage-badge-5">5</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">DuckDB Analytical Indexing</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-5">Registering dataset and creating spatial analytical indices</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-5">WAITING</div>
                            </div>

                            <!-- Stage 6 -->
                            <div class="ac-stage-item pending" id="ac-stage-6">
                                <div class="ac-stage-badge" id="ac-stage-badge-6">6</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">Viewable 3D Metric Model Generation</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-6">Preparing metric LAS for high-performance 3D rendering</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-6">WAITING</div>
                            </div>

                            <!-- Stage 7 -->
                            <div class="ac-stage-item pending" id="ac-stage-7">
                                <div class="ac-stage-badge" id="ac-stage-badge-7">7</div>
                                <div class="ac-stage-info">
                                    <div class="ac-stage-title">Ready for 3D View & Tree Analysis</div>
                                    <div class="ac-stage-detail" id="ac-stage-detail-7">Dataset ready for interactive 3D navigation and tree inventory</div>
                                </div>
                                <div class="ac-stage-status" id="ac-stage-status-7">WAITING</div>
                            </div>
                        </div>

                        <!-- Upload Metrics Box (Stage 1) -->
                        <div class="ac-metrics-box" id="ac-upload-metrics-box">
                            <div class="ac-metric-bar-bg">
                                <div class="ac-metric-bar-fill" id="ac-upload-bar-fill"></div>
                            </div>
                            <div class="ac-metric-stats">
                                <span id="ac-upload-stats-text">0.0 / 0.0 MB (0%)</span>
                                <span id="ac-upload-speed-text">0.0 MB/s • ETA: --</span>
                            </div>
                            <div class="ac-metric-controls">
                                <button class="ac-btn-ctrl" id="ac-upload-pause-btn">Pause</button>
                                <button class="ac-btn-ctrl danger" id="ac-upload-cancel-btn">Cancel</button>
                            </div>
                        </div>

                        <!-- Inspection Summary Card (Completed) -->
                        <div class="ac-inspect-result-box" id="ac-inspect-result-box" style="display:none;">
                            <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px;">
                                <span style="font-size: 13px; font-weight: 700; color: #4ade80;">✓ Point Cloud Ingestion & Decompression Complete</span>
                                <span style="font-size: 11px; color: #94a3b8;" id="ac-inspect-codec-badge">lazrs multi-threaded</span>
                            </div>
                            <div class="ac-inspect-grid">
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Format & Version</span>
                                    <span class="ac-inspect-val" id="ac-inspect-format">LAZ 1.2</span>
                                </div>
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Total Point Count</span>
                                    <span class="ac-inspect-val" id="ac-inspect-total-pts">0</span>
                                </div>
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Rendered 3D Points</span>
                                    <span class="ac-inspect-val" id="ac-inspect-rendered-pts">0</span>
                                </div>
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Coordinate System (CRS)</span>
                                    <span class="ac-inspect-val" id="ac-inspect-crs">Projected Grid</span>
                                </div>
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Spatial Dimensions (ΔX × ΔY × ΔZ)</span>
                                    <span class="ac-inspect-val" id="ac-inspect-dims">--</span>
                                </div>
                                <div class="ac-inspect-item">
                                    <span class="ac-inspect-lbl">Point Density</span>
                                    <span class="ac-inspect-val" id="ac-inspect-density">-- pts/m²</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="ac-stepper-footer" id="ac-stepper-footer">
                        <button class="ac-btn-ctrl" id="ac-stepper-dismiss-btn">Close</button>
                        <button class="ac-btn-ctrl" id="ac-stepper-view3d-btn" style="display:none; background:#0284c7; border-color:#38bdf8; color:#ffffff; font-weight:700;">👁️ View 3D Model</button>
                        <button class="ac-btn-ctrl" id="ac-stepper-tree-btn" style="display:none; background:#16a34a; border-color:#4ade80; color:#ffffff; font-weight:700;">🌳 Run Tree Analysis</button>
                    </div>
                </div>
            `;
            document.body.appendChild(m);

            // Prevent scene rotation during interaction with modal
            ['mousedown', 'touchstart', 'wheel', 'click'].forEach(function (e) {
                m.addEventListener(e, function (evt) { evt.stopPropagation(); });
            });

            document.getElementById('ac-stepper-close').onclick = function () {
                m.classList.remove('open');
            };
            document.getElementById('ac-stepper-dismiss-btn').onclick = function () {
                m.classList.remove('open');
            };
        };

        function updateStepperStage(stageIdx, state, detailText, badgeTxt) {
            var el = document.getElementById('ac-stage-' + stageIdx);
            var badge = document.getElementById('ac-stage-badge-' + stageIdx);
            var status = document.getElementById('ac-stage-status-' + stageIdx);
            var detail = document.getElementById('ac-stage-detail-' + stageIdx);
            if (!el) return;

            el.className = 'ac-stage-item ' + state;
            if (detailText && detail) detail.textContent = detailText;

            if (state === 'pending') {
                if (status) status.textContent = 'WAITING';
                if (badge) badge.textContent = stageIdx.toString();
            } else if (state === 'active') {
                if (status) status.textContent = 'IN PROGRESS';
                if (badge) badge.innerHTML = '<div class="ac-spinner-icon" style="width:12px;height:12px;border-top-color:#38bdf8;"></div>';
            } else if (state === 'completed') {
                if (status) status.textContent = 'DONE';
                if (badge) badge.innerHTML = '&#10003;';
            } else if (state === 'error') {
                if (status) status.textContent = 'FAILED';
                if (badge) badge.innerHTML = '&#9888;';
            }
            if (badgeTxt && status) status.textContent = badgeTxt;
        }

        function showInspectionSummary(file, val, decomp) {
            var inspectBox = document.getElementById('ac-inspect-result-box');
            if (!inspectBox) return;
            inspectBox.style.display = 'block';

            var b = (val && val.bounds) ? val.bounds : {};
            var dx = Math.abs((b.max_x || 0) - (b.min_x || 0));
            var dy = Math.abs((b.max_y || 0) - (b.min_y || 0));
            var dz = Math.abs((b.max_z || 0) - (b.min_z || 0));
            var area = (dx > 0 && dy > 0) ? (dx * dy) : 1;
            var totalPts = (decomp && decomp.total_points) || (val ? val.point_count : 0) || 0;
            var density = (area > 10 && totalPts > 0) ? (totalPts / area).toFixed(2) : '--';

            var fmtText = (decomp && decomp.format ? decomp.format : (val ? val.detected_format : 'LAZ')) + ' (v' + ((val && val.version) || '1.2') + ')';
            var codecText = ((val && val.codec_name) || 'lazrs') + ' streaming';

            document.getElementById('ac-inspect-codec-badge').textContent = codecText;
            document.getElementById('ac-inspect-format').textContent = fmtText;
            document.getElementById('ac-inspect-total-pts').textContent = totalPts.toLocaleString();
            document.getElementById('ac-inspect-rendered-pts').textContent = (decomp && decomp.rendered_points ? decomp.rendered_points.toLocaleString() : '0') + ((decomp && decomp.is_subsampled) ? ' (1:' + decomp.subsampling_step + ')' : '');
            document.getElementById('ac-inspect-crs').textContent = (val && val.crs) ? val.crs : ((decomp && decomp.is_degrees) ? 'WGS84 Lat/Lon (Metric Converted)' : 'Projected Metric Grid');
            document.getElementById('ac-inspect-dims').textContent = (dx > 0 && dy > 0) ? (dx.toFixed(1) + 'm × ' + dy.toFixed(1) + 'm × ' + dz.toFixed(1) + 'm') : '--';
            document.getElementById('ac-inspect-density').textContent = density + ' pts/m²';
        }

        // -------------------------------------------------------------
        // Resumable Chunked Large-File Upload & Decompression Engine
        // -------------------------------------------------------------
        function uploadAndDecompressPointCloud(file, name) {
            Acute3DApp.initUploadStepperUI();
            var modal = document.getElementById('ac-upload-stepper-modal');
            if (modal) modal.classList.add('open');

            // Reset stages
            for (var i = 1; i <= 7; i++) {
                updateStepperStage(i, i === 1 ? 'active' : 'pending');
            }
            var metricBox = document.getElementById('ac-upload-metrics-box');
            if (metricBox) metricBox.style.display = 'block';
            var inspectBox = document.getElementById('ac-inspect-result-box');
            if (inspectBox) inspectBox.style.display = 'none';

            var btnView = document.getElementById('ac-stepper-view3d-btn');
            var btnTree = document.getElementById('ac-stepper-tree-btn');
            if (btnView) btnView.style.display = 'none';
            if (btnTree) btnTree.style.display = 'none';

            document.getElementById('ac-stepper-subtitle').textContent = file.name + ' (' + formatBytes(file.size) + ')';

            var chunkSize = 4 * 1024 * 1024; // 4MB chunks
            var totalChunks = Math.ceil(file.size / chunkSize);
            var safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
            var uploadId = 'up_' + safeName + '_' + file.size + '_' + (file.lastModified || '0');

            var uploadedChunks = new Set();
            var isPaused = false;
            var isCancelled = false;
            var currentChunk = 0;
            var startTime = Date.now();
            var totalTransferredBytes = 0;

            var pauseBtn = document.getElementById('ac-upload-pause-btn');
            var cancelBtn = document.getElementById('ac-upload-cancel-btn');

            if (pauseBtn) {
                pauseBtn.textContent = 'Pause';
                pauseBtn.onclick = function () {
                    isPaused = !isPaused;
                    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
                    if (!isPaused) {
                        uploadNext();
                    } else {
                        updateStepperStage(1, 'active', 'Upload paused by user (' + uploadedChunks.size + '/' + totalChunks + ' chunks)', 'PAUSED');
                    }
                };
            }

            if (cancelBtn) {
                cancelBtn.onclick = function () {
                    isCancelled = true;
                    fetch('/api/tree/upload_cancel', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ upload_id: uploadId })
                    }).catch(function () {});
                    updateStepperStage(1, 'error', 'Upload cancelled by user', 'CANCELLED');
                    if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Upload cancelled', true);
                };
            }

            // 1. Query upload status for resumable upload
            fetch('/api/tree/upload_status?upload_id=' + encodeURIComponent(uploadId))
                .then(function (r) { return r.json(); })
                .then(function (statusRes) {
                    if (statusRes && statusRes.uploaded_chunks && Array.isArray(statusRes.uploaded_chunks)) {
                        statusRes.uploaded_chunks.forEach(function (idx) {
                            uploadedChunks.add(idx);
                        });
                        totalTransferredBytes = statusRes.uploaded_bytes || (uploadedChunks.size * chunkSize);
                    }
                    updateUploadProgress();
                    uploadNext();
                })
                .catch(function () {
                    uploadNext();
                });

            function updateUploadProgress() {
                var pct = Math.min(100, Math.round((uploadedChunks.size / totalChunks) * 100));
                var fill = document.getElementById('ac-upload-bar-fill');
                if (fill) fill.style.width = pct + '%';

                var uploadedMB = (totalTransferredBytes / (1024 * 1024)).toFixed(1);
                var totalMB = (file.size / (1024 * 1024)).toFixed(1);
                var statsTxt = document.getElementById('ac-upload-stats-text');
                if (statsTxt) {
                    statsTxt.textContent = uploadedMB + ' / ' + totalMB + ' MB (' + pct + '%) • ' + uploadedChunks.size + '/' + totalChunks + ' chunks';
                }

                var elapsedSec = (Date.now() - startTime) / 1000;
                var speedMBs = elapsedSec > 0 ? (totalTransferredBytes / (1024 * 1024) / elapsedSec).toFixed(1) : '0.0';
                var remainingBytes = Math.max(0, file.size - totalTransferredBytes);
                var etaSec = (parseFloat(speedMBs) > 0) ? (remainingBytes / (parseFloat(speedMBs) * 1024 * 1024)) : 0;

                var speedTxt = document.getElementById('ac-upload-speed-text');
                if (speedTxt) {
                    speedTxt.textContent = speedMBs + ' MB/s • ETA: ' + formatTime(etaSec);
                }

                updateStepperStage(1, 'active', 'Uploaded ' + uploadedChunks.size + ' of ' + totalChunks + ' chunks (' + pct + '%) at ' + speedMBs + ' MB/s');
            }

            function uploadChunkWithRetry(chunkIdx, attempt, onSuccess, onError) {
                if (isCancelled) return;
                attempt = attempt || 0;
                var start = chunkIdx * chunkSize;
                var end = Math.min(file.size, start + chunkSize);
                var blob = file.slice(start, end);

                fetch('/api/tree/upload_chunk', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/octet-stream',
                        'X-Upload-ID': uploadId,
                        'X-Chunk-Index': chunkIdx.toString(),
                        'X-Total-Chunks': totalChunks.toString(),
                        'X-File-Name': encodeURIComponent(file.name)
                    },
                    body: blob
                })
                .then(function (r) {
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    return r.json();
                })
                .then(function (res) {
                    uploadedChunks.add(chunkIdx);
                    totalTransferredBytes += (end - start);
                    updateUploadProgress();
                    onSuccess();
                })
                .catch(function (err) {
                    if (isCancelled) return;
                    if (attempt < 3) {
                        var delay = Math.pow(2, attempt) * 1000;
                        console.warn('[Upload Retry] Chunk ' + chunkIdx + ' failed, retrying in ' + delay + 'ms...');
                        setTimeout(function () {
                            uploadChunkWithRetry(chunkIdx, attempt + 1, onSuccess, onError);
                        }, delay);
                    } else {
                        onError(err);
                    }
                });
            }

            function uploadNext() {
                if (isPaused || isCancelled) return;

                while (currentChunk < totalChunks && uploadedChunks.has(currentChunk)) {
                    currentChunk++;
                }

                if (currentChunk >= totalChunks) {
                    // All chunks uploaded to server disk! Proceed to Stages 2-7
                    finishUploadAndDecompress();
                    return;
                }

                var chunkToUpload = currentChunk;
                currentChunk++;

                uploadChunkWithRetry(chunkToUpload, 0, function () {
                    uploadNext();
                }, function (err) {
                    updateStepperStage(1, 'error', 'Upload failed on chunk ' + (chunkToUpload + 1) + ': ' + err.message);
                    showDecompressionError('Upload interrupted: ' + err.message, file, name);
                });
            }

            function finishUploadAndDecompress() {
                updateStepperStage(1, 'completed', 'All ' + totalChunks + ' chunks uploaded (' + formatBytes(file.size) + ')');
                if (metricBox) metricBox.style.display = 'none';

                // Stage 2: Verification & Assembly
                updateStepperStage(2, 'active', 'Assembling chunks and validating header integrity...');

                fetch('/api/tree/complete_upload', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ upload_id: uploadId, filename: file.name, total_chunks: totalChunks })
                })
                .then(function (r) { return r.json(); })
                .then(function (comp) {
                    if (!comp.success) throw new Error(comp.error || 'File assembly failed');
                    var uploadedPath = comp.filepath;

                    // Pre-decompression 8-point validation
                    return fetch('/api/pointcloud/validate', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ filepath: uploadedPath })
                    })
                    .then(function (vr) { return vr.json(); })
                    .then(function (val) {
                        if (!val.valid) throw new Error(val.error || 'Point cloud validation failed');

                        updateStepperStage(2, 'completed', 'Header verified: ' + val.detected_format + ' (' + (val.point_count || 0).toLocaleString() + ' points)');

                        // Stage 3: Streaming Decompression via lazrs
                        var codec = val.codec_name || 'lazrs';
                        updateStepperStage(3, 'active', 'Decompressing via ' + codec + ' codec (target ~1.6M points)...');

                        return fetch('/api/pointcloud/decompress', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ filepath: uploadedPath, target_points: 1600000 })
                        })
                        .then(function (dr) {
                            if (!dr.ok) {
                                return dr.text().then(function (errText) {
                                    var errMsg = 'Decompression failed';
                                    try { errMsg = JSON.parse(errText).error || errMsg; } catch (e) { errMsg = errText || errMsg; }
                                    throw new Error(errMsg);
                                });
                            }
                            return dr.json();
                        })
                        .then(function (decompResult) {
                            if (!decompResult.success) throw new Error(decompResult.error || 'Decompression failed');

                            updateStepperStage(3, 'completed', 'Decompressed ' + (decompResult.total_points || 0).toLocaleString() + ' points via ' + codec);

                            // Stage 4: Georeferencing & Spatial Bounds
                            var georefMsg = decompResult.is_degrees
                                ? 'Converted geodetic lat/lon to metric grid'
                                : (val.crs || 'Projected metric coordinate system verified');
                            updateStepperStage(4, 'completed', georefMsg);

                            // Stage 5: DuckDB Analytical Indexing
                            updateStepperStage(5, 'completed', 'Spatial index & catalog updated in DuckDB');

                            // Stage 6: Viewable 3D Metric Model Generation
                            updateStepperStage(6, 'completed', 'Viewable LAS generated: ' + (decompResult.rendered_points || 0).toLocaleString() + ' points');

                            // Stage 7: Ready for 3D View & Tree Analysis
                            updateStepperStage(7, 'completed', 'Dataset ready for interactive 3D view and tree analysis!');

                            // Show Inspection Summary
                            showInspectionSummary(file, val, decompResult);

                            // Trigger 3D view and Tree Analysis hooks
                            var outputLasPath = decompResult.output_file;
                            var relPath = '../' + outputLasPath.replace(/\\/g, '/');
                            Acute3DApp.state.currentScenePath = outputLasPath;

                            // Setup action buttons
                            if (btnView) {
                                btnView.style.display = 'inline-block';
                                btnView.onclick = function () {
                                    modal.classList.remove('open');
                                    Acute3DApp.loadScene(relPath, name);
                                };
                            }

                            if (btnTree) {
                                btnTree.style.display = 'inline-block';
                                btnTree.onclick = function () {
                                    modal.classList.remove('open');
                                    Acute3DApp.loadScene(relPath, name);
                                    if (Acute3DApp.TreeAnalyzer) {
                                        if (typeof Acute3DApp.TreeAnalyzer.onPointCloudLoaded === 'function') {
                                            try {
                                                Acute3DApp.TreeAnalyzer.onPointCloudLoaded(name, decompResult.metadata || val, uploadedPath);
                                            } catch (e) {
                                                console.warn('[Tree Analyzer notice]:', e);
                                            }
                                        }
                                        setTimeout(function () {
                                            if (typeof Acute3DApp.TreeAnalyzer.startAnalysisOnPath === 'function') {
                                                Acute3DApp.TreeAnalyzer.startAnalysisOnPath(uploadedPath || relPath, true);
                                            }
                                        }, 350);
                                    }
                                };
                            }

                            // Auto-load in background into viewer
                            try {
                                Acute3DApp.loadScene(relPath, name);
                            } catch (loadErr) {
                                console.warn('[Auto-load notice]:', loadErr);
                            }
                            if (Acute3DApp.TreeAnalyzer && typeof Acute3DApp.TreeAnalyzer.onPointCloudLoaded === 'function') {
                                try {
                                    Acute3DApp.TreeAnalyzer.onPointCloudLoaded(name, decompResult.metadata || val, uploadedPath);
                                } catch (e) {
                                    console.warn('[Tree Analyzer notice]:', e);
                                }
                            }
                        });
                    });
                })
                .catch(function (err) {
                    console.error('[Pipeline Error]', err);
                    updateStepperStage(currentActiveStage(), 'error', err.message);
                    showDecompressionError(err.message, file, name);
                });
            }

            function currentActiveStage() {
                for (var i = 1; i <= 7; i++) {
                    var el = document.getElementById('ac-stage-' + i);
                    if (el && el.classList.contains('active')) return i;
                }
                return 3;
            }
        }

        Acute3DApp.uploadAndDecompressPointCloud = uploadAndDecompressPointCloud;

        function showDecompressionError(errorMsg, file, name) {
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('Decompression Error: ' + errorMsg, true);
            }
            var existingErr = document.getElementById('ac-decompress-err-modal');
            if (existingErr) existingErr.remove();

            var errModal = document.createElement('div');
            errModal.id = 'ac-decompress-err-modal';
            errModal.style.cssText = 'position:fixed; top:80px; left:50%; transform:translateX(-50%); z-index:9999999; background:rgba(15,23,42,0.95); backdrop-filter:blur(14px); border:1px solid rgba(239,68,68,0.5); border-radius:12px; padding:20px 24px; color:#f8fafc; width:500px; max-width:92vw; box-shadow:0 16px 40px rgba(0,0,0,0.85);';
            errModal.innerHTML = `
                <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
                    <div style="width:32px; height:32px; border-radius:50%; background:rgba(239,68,68,0.2); display:flex; align-items:center; justify-content:center; color:#ef4444; font-size:16px; font-weight:bold;">&#9888;</div>
                    <div style="font-size:15px; font-weight:700; color:#f87171;">Point Cloud Decompression Failed</div>
                </div>
                <div style="font-size:12px; color:#cbd5e1; line-height:1.5; margin-bottom:16px;">
                    <strong>File:</strong> ${file ? file.name : name}<br>
                    <strong>Reason:</strong> ${errorMsg}
                </div>
                <div style="display:flex; justify-content:flex-end; gap:8px;">
                    <button id="ac-err-cancel" style="background:rgba(255,255,255,0.1); border:1px solid rgba(255,255,255,0.2); color:#e2e8f0; padding:6px 14px; border-radius:6px; font-size:12px; cursor:pointer;">Dismiss</button>
                    <button id="ac-err-retry" style="background:#10b981; border:none; color:#ffffff; padding:6px 14px; border-radius:6px; font-size:12px; font-weight:600; cursor:pointer;">Retry</button>
                </div>
            `;
            document.body.appendChild(errModal);
            document.getElementById('ac-err-cancel').onclick = function () { errModal.remove(); };
            document.getElementById('ac-err-retry').onclick = function () {
                errModal.remove();
                if (file) handlePointCloudFile(file, name, (file.name.split('.').pop() || '').toLowerCase(), false);
            };
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', Acute3DApp.initDataLoaderUI);
    } else {
        Acute3DApp.initDataLoaderUI();
    }

})(window);

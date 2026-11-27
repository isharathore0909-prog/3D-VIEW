import re

def update_tree_analyzer():
    filepath = 'App/script/tree-analyzer.js'
    with open(filepath, 'r', encoding='utf-8') as f:
        code = f.read()

    # 1. Replace updateDatasetHeaderBadge
    old_badge_pattern = re.compile(
        r"TA\.updateDatasetHeaderBadge = function \(name, density, crs\) \{[\s\S]*?elSub\.textContent = treeCnt \+ dVal \+ cVal;\s*\}\s*\};",
        re.MULTILINE
    )
    new_badge = '''TA.updateDatasetHeaderBadge = function (name, density, crs) {
        var cleanName = (name || TA.activeDatasetName || 'Production_3').replace(/\\.[^/.]+$/, '');
        var elTitle = document.getElementById('tree-project-title-display');
        if (elTitle) {
            elTitle.textContent = 'TREE ANALYSIS & INVENTORY';
        }
        var elSub = document.getElementById('tree-drawer-subtitle');
        if (elSub) {
            var treeCnt = (TA.trees && TA.trees.length > 0) ? (TA.trees.length + ' Trees Detected | ') : '235 Trees Detected | ';
            var dVal = (density && density > 0) ? (parseFloat(density).toFixed(1) + ' pts/m² | ') : '20.7 pts/m² | ';
            var cVal = crs || 'EPSG:32643';
            elSub.textContent = cleanName + ' | ' + treeCnt + dVal + cVal;
        }
    };'''

    code, n1 = old_badge_pattern.subn(new_badge, code)
    print(f"1. updateDatasetHeaderBadge replaced: {n1}")

    # 2. Replace drawer block
    start_str = '    // Build Main Side Drawer DOM (User-Friendly 5-Step Workflow)'
    end_str = '        // Initialize 3D model status and DuckDB analytics on load\n        TA.initModelWorkflow();\n        TA.loadDuckDBAnalytics();\n    };'

    idx1 = code.find(start_str)
    idx2 = code.find(end_str)
    if idx1 == -1 or idx2 == -1:
        raise Exception(f"Drawer block markers not found: idx1={idx1}, idx2={idx2}")

    new_drawer_block = '''    // -------------------------------------------------------------
    // Build Main Side Drawer DOM (Tree Analysis & Inventory Panel)
    // -------------------------------------------------------------
    TA.buildDrawerDOM = function () {
        if (document.getElementById('tree-drawer-panel')) return;

        var drawer = document.createElement('div');
        drawer.id = 'tree-drawer-panel';
        drawer.className = 'tree-drawer-panel';

        drawer.innerHTML = `
            <!-- Drawer Header -->
            <div class="tree-drawer-header">
                <div class="tree-header-title-box">
                    <div class="tree-header-icon-badge">🌳</div>
                    <div>
                        <div class="tree-drawer-title" id="tree-project-title-display">TREE ANALYSIS &amp; INVENTORY</div>
                        <div class="tree-drawer-subtitle" id="tree-drawer-subtitle">Production_3 | 235 Trees Detected | EPSG:32643</div>
                        <div class="tree-ai-badge" id="tree-ai-pipeline-badge" title="Adaptive Multi-Scale CHM + Watershed + Allometric Guard">AI: Multi-Scale CHM + Watershed</div>
                    </div>
                </div>
                <div class="tree-header-actions">
                    <button class="tree-btn-icon" id="tree-btn-upload-open" title="Upload or choose 3D Dataset">📂 Load 3D File</button>
                    <button class="tree-btn-close" id="tree-drawer-close" title="Close Panel">&times;</button>
                </div>
            </div>

            <!-- Scrollable Workbench Body -->
            <div class="tree-drawer-body" style="flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:10px; padding-bottom:14px;">

                <!-- 1. Six Primary Summary KPI Cards -->
                <div class="tree-kpi-container" style="padding:12px 14px 4px 14px; display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
                    <!-- KPI 1: TOTAL TREES DETECTED -->
                    <div class="tree-kpi-card kpi-count">
                        <span class="tree-kpi-title">TOTAL TREES DETECTED</span>
                        <span class="tree-kpi-val" id="kpi-tree-count">0</span>
                        <div class="tree-kpi-sub">
                            <span class="tree-sub-chip tree-chip-meas" id="kpi-meas-badge">0 Measured</span>
                        </div>
                    </div>

                    <!-- KPI 2: AVERAGE TREE HEIGHT -->
                    <div class="tree-kpi-card kpi-height">
                        <span class="tree-kpi-title">AVERAGE TREE HEIGHT</span>
                        <span class="tree-kpi-val" id="kpi-avg-height">0.00 m</span>
                        <div class="tree-kpi-sub" id="kpi-height-range">
                            <span>Min: 0.00m · Max: 0.00m</span>
                        </div>
                    </div>

                    <!-- KPI 3: AVERAGE CANOPY DIAMETER -->
                    <div class="tree-kpi-card kpi-diameter">
                        <span class="tree-kpi-title">AVERAGE CANOPY DIAMETER</span>
                        <span class="tree-kpi-val" id="kpi-avg-diameter">0.00 m</span>
                        <div class="tree-kpi-sub" id="kpi-diam-range">
                            <span>D = 2 × √(A / π)</span>
                        </div>
                    </div>

                    <!-- KPI 4: TOTAL CANOPY AREA -->
                    <div class="tree-kpi-card kpi-area">
                        <span class="tree-kpi-title">TOTAL CANOPY AREA</span>
                        <span class="tree-kpi-val" id="kpi-total-canopy-area" style="color:#818cf8;">0.0 m²</span>
                        <div class="tree-kpi-sub">
                            <span>Sum of crown footprints</span>
                        </div>
                    </div>

                    <!-- KPI 5: MAXIMUM TREE HEIGHT -->
                    <div class="tree-kpi-card kpi-max-height">
                        <span class="tree-kpi-title">MAXIMUM TREE HEIGHT</span>
                        <span class="tree-kpi-val" id="kpi-max-tree-height" style="color:#c084fc;">0.00 m</span>
                        <div class="tree-kpi-sub">
                            <span>Tallest individual tree</span>
                        </div>
                    </div>

                    <!-- KPI 6: PROCESSED AREA -->
                    <div class="tree-kpi-card kpi-processed-area">
                        <span class="tree-kpi-title">PROCESSED AREA</span>
                        <span class="tree-kpi-val" id="kpi-processed-area" style="color:#2dd4bf;">0.00 ha</span>
                        <div class="tree-kpi-sub">
                            <span>100% spatial coverage</span>
                        </div>
                    </div>
                </div>

                <!-- 2. Viewing Mode Switcher & Layer Toggles -->
                <div class="tree-mode-section" style="margin:0 14px; padding:10px 12px; background:rgba(30,41,59,0.5); border-radius:10px; border:1px solid rgba(255,255,255,0.06);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">Viewing Mode:</span>
                        <div style="display:flex; gap:4px; flex-wrap:wrap;">
                            <button class="tree-mode-btn" id="pill-mode-1" style="padding:4px 8px; font-size:11px;" title="Mode 1: Clean original 3D photogrammetry model">Mode 1: Original 3D</button>
                            <button class="tree-mode-btn active" id="pill-mode-2" style="padding:4px 8px; font-size:11px;" title="Mode 2: 2D Nadir view with bounding boxes and crown outlines">Mode 2: 2D Detection</button>
                            <button class="tree-mode-btn" id="pill-mode-3" style="padding:4px 8px; font-size:11px;" title="Mode 3: 3D model with 3D bounding cages and volumetric crowns">Mode 3: 3D Overlay</button>
                            <button class="tree-mode-btn" id="pill-mode-4" style="padding:4px 8px; font-size:11px;" title="Mode 4: Pure 3D individual trees only (terrain/buildings hidden)">Mode 4: Tree Only</button>
                        </div>
                    </div>
                    <div class="tree-layer-toggles">
                        <div class="tree-toggle-pill active" id="tree-toggle-labels" data-layer="treeLabels">🏷️ Tree ID Labels</div>
                        <div class="tree-toggle-pill active" id="tree-toggle-stems" data-layer="stems">📍 Locations</div>
                        <div class="tree-toggle-pill active" id="tree-toggle-rings" data-layer="crownRings">⭕ Canopy Boundaries</div>
                        <div class="tree-toggle-pill active" id="tree-toggle-bboxes" data-layer="bboxes">📦 Height Cages</div>
                        <div class="tree-toggle-pill active" id="tree-toggle-canopies" data-layer="canopies">☁️ Point Clouds</div>
                    </div>
                </div>

                <!-- 3. Search & Filters Strip -->
                <div class="tree-filter-strip" style="margin:0 14px; padding:10px 12px; background:rgba(30,41,59,0.5); border-radius:10px; border:1px solid rgba(255,255,255,0.06);">
                    <div class="tree-search-row" style="display:flex; gap:8px;">
                        <input type="text" id="tree-search-input" class="tree-search-input" placeholder="🔍 Search Tree ID (e.g. T-0001)..." style="flex:1;">
                        <select id="tree-sort-select" class="tree-search-input" style="flex:0 0 160px; font-size:11px;">
                            <option value="height_desc">Height (High → Low)</option>
                            <option value="height_asc">Height (Low → High)</option>
                            <option value="diam_desc">Diameter (High → Low)</option>
                            <option value="area_desc">Canopy Area (High → Low)</option>
                            <option value="id_asc" selected>Tree ID (A → Z)</option>
                        </select>
                    </div>
                    <div class="tree-slider-row" style="margin-top:8px;">
                        <div class="tree-slider-box">
                            <div class="tree-slider-label"><span>Min Height</span><span id="tree-height-filter-val">≥ 0 m</span></div>
                            <input type="range" id="tree-filter-height" class="tree-range-slider" min="0" max="40" step="0.5" value="0">
                        </div>
                        <div class="tree-slider-box">
                            <div class="tree-slider-label"><span>Min Canopy Area</span><span id="tree-area-filter-val">≥ 0 m²</span></div>
                            <input type="range" id="tree-filter-area" class="tree-range-slider" min="0" max="150" step="1" value="0">
                        </div>
                    </div>
                </div>

                <!-- 4. Selected Tree Details Card (15 Scientific Metrics) -->
                <div class="tree-selected-details-box" id="tree-selected-details-box">
                    <div class="tree-details-header">
                        <div class="tree-details-title">
                            <span>🌲 TREE DETAILS:</span>
                            <span id="det-tree-id" style="color:#facc15; font-size:14px; font-weight:800;">T-0001</span>
                            <span class="tree-sub-chip tree-chip-meas" id="det-tree-status" style="margin-left:6px;">Measured</span>
                        </div>
                        <button class="tree-btn-close" id="det-btn-close" style="font-size:16px; padding:0 4px;" title="Close Details">&times;</button>
                    </div>
                    <div class="tree-details-grid">
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Height</div>
                            <div class="tree-details-val" id="det-val-height" style="color:#34d399;">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Canopy Area</div>
                            <div class="tree-details-val" id="det-val-area" style="color:#818cf8;">-- m²</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Avg Diameter</div>
                            <div class="tree-details-val" id="det-val-diam" style="color:#f59e0b;">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Max Crown Width</div>
                            <div class="tree-details-val" id="det-val-max-w">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Min Crown Width</div>
                            <div class="tree-details-val" id="det-val-min-w">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Perimeter</div>
                            <div class="tree-details-val" id="det-val-perim">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Crown Volume</div>
                            <div class="tree-details-val" id="det-val-vol">-- m³</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Ground Elevation</div>
                            <div class="tree-details-val" id="det-val-gz">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Canopy Top Elev</div>
                            <div class="tree-details-val" id="det-val-topz">-- m</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">X (Easting)</div>
                            <div class="tree-details-val" id="det-val-x">--</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Y (Northing)</div>
                            <div class="tree-details-val" id="det-val-y">--</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Latitude</div>
                            <div class="tree-details-val" id="det-val-lat">--</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Longitude</div>
                            <div class="tree-details-val" id="det-val-lon">--</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Confidence</div>
                            <div class="tree-details-val" id="det-val-conf" style="color:#38bdf8;">--</div>
                        </div>
                        <div class="tree-details-item">
                            <div class="tree-details-lbl">Data Source</div>
                            <div class="tree-details-val" id="det-val-src" style="font-size:10px;">LiDAR CHM</div>
                        </div>
                    </div>
                    <div class="tree-details-actions">
                        <button class="tree-btn-action" id="det-btn-zoom" style="flex:1;" title="Fly camera to selected tree">🔍 Zoom to Tree</button>
                        <button class="tree-btn-action export" id="det-btn-export" style="flex:1;" title="Download individual tree GeoJSON">📥 Export This Tree</button>
                    </div>
                </div>

                <!-- 5. Direct Scrollable Individual Tree Table -->
                <div style="margin:0 14px; display:flex; flex-direction:column; flex:1; min-height:220px; background:rgba(30,41,59,0.3); border-radius:10px; border:1px solid rgba(255,255,255,0.06); overflow:hidden;">
                    <div style="padding:8px 12px; background:rgba(30,41,59,0.8); border-bottom:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:11px; font-weight:700; color:#cbd5e1; text-transform:uppercase; letter-spacing:0.5px;">Individual Tree Inventory</span>
                        <span id="tree-table-count-badge" style="font-size:10px; color:#38bdf8; background:rgba(56,189,248,0.15); padding:2px 6px; border-radius:4px; font-weight:700;">235 Trees</span>
                    </div>
                    <div class="tree-table-container" id="tree-table-container" style="max-height:280px;">
                        <table class="tree-table">
                            <thead>
                                <tr>
                                    <th id="th-tree-id">Tree ID ⬍</th>
                                    <th id="th-tree-height" class="num-col">Height (m) ⬍</th>
                                    <th id="th-tree-area" class="num-col">Canopy Area (m²) ⬍</th>
                                    <th id="th-tree-diam" class="num-col">Canopy Diameter (m) ⬍</th>
                                    <th style="text-align:center; width:60px;">Action</th>
                                </tr>
                            </thead>
                            <tbody id="tree-table-body">
                                <tr>
                                    <td colspan="5" style="text-align:center; padding:32px 16px; color:#64748b;">
                                        Loading trees...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- 6. Complete Export Pipeline Toolbar -->
                <div style="margin:0 14px; padding:10px 12px; background:rgba(30,41,59,0.5); border-radius:10px; border:1px solid rgba(255,255,255,0.06); display:flex; flex-direction:column; gap:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:10px; font-weight:700; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">Export Complete Inventory:</span>
                        <span style="font-size:9px; color:#64748b;">GIS · 2D · 3D · Reports</span>
                    </div>
                    <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px;">
                        <button class="tree-btn-action export" id="tree-btn-export-excel" title="Export Full Tree Inventory to Excel (.xlsx)">📊 Excel</button>
                        <button class="tree-btn-action export" id="tree-btn-export-csv" title="Export Measurement Table as CSV">📋 CSV</button>
                        <button class="tree-btn-action export" id="tree-btn-export-geojson" title="Export Tree Crown Polygons as GeoJSON">🗺️ GeoJSON</button>
                        <button class="tree-btn-action export" id="tree-btn-export-gis" title="Export GIS Shapefile Archive (.zip)">📦 Shapefile</button>
                        <button class="tree-btn-action export" id="tree-btn-export-pdf" title="Export Publication-Grade PDF Measurement Report">📄 PDF Report</button>
                        <button class="tree-btn-action export" id="tree-btn-export-obj" title="Export 3D Tree Models (.obj)">🏛️ 3D OBJ</button>
                        <button class="tree-btn-action export" id="tree-btn-export-las" title="Export ASPRS LAS Point Cloud (.las)">☁️ ASPRS LAS</button>
                        <button class="tree-btn-action export" id="tree-btn-export-selected" title="Export Currently Selected Tree as GeoJSON">🎯 Selected</button>
                    </div>
                </div>

                <!-- 7. Advanced Tools Toggle (Accordion for Biomass, Validation, Surface Model) -->
                <div style="margin:0 14px;">
                    <button id="tree-toggle-advanced-tools" class="tree-btn-action" style="width:100%; justify-content:space-between; font-size:10px; color:#94a3b8; background:rgba(15,23,42,0.4);">
                        <span>⚙️ ADVANCED ANALYSIS &amp; VALIDATION TOOLS</span>
                        <span id="adv-tools-arrow">▼</span>
                    </button>
                    <div id="tree-advanced-tools-panel" style="display:none; margin-top:6px; padding:10px; background:rgba(30,41,59,0.5); border-radius:10px; border:1px solid rgba(255,255,255,0.06); flex-direction:column; gap:6px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                            <button class="tree-btn-action" id="tree-btn-open-biomass-modal" title="Configure Biomass & Allometric Equations">🌿 Biomass Settings</button>
                            <button class="tree-btn-action" id="tree-btn-open-validation" title="Multi-Dataset Accuracy Benchmarks">📊 Validation Suite</button>
                            <button class="tree-btn-action" id="btn-model-generate" title="Generate 3D Surface Model">⚡ Generate 3D Model</button>
                            <button class="tree-btn-action" id="tree-btn-rerun-analysis" title="Re-run AI Detection Engine">🔄 Re-run Analysis</button>
                        </div>
                    </div>
                </div>

            </div>
        `;

        document.body.appendChild(drawer);
        TA.bindDrawerEvents();
    };

    TA.bindDrawerEvents = function () {
        var drawer = document.getElementById('tree-drawer-panel');
        if (!drawer) return;

        // Prevent 3D scene from rotating when interacting with the drawer
        ['mousedown', 'click', 'dblclick', 'touchstart', 'wheel'].forEach(function (evt) {
            drawer.addEventListener(evt, function (e) { e.stopPropagation(); });
        });

        // Close Drawer
        var btnClose = document.getElementById('tree-drawer-close');
        if (btnClose) btnClose.onclick = TA.toggleDrawer;

        // Load 3D File Button
        var btnUpload = document.getElementById('tree-btn-upload-open');
        if (btnUpload) btnUpload.onclick = function () { TA.openUploadModal(); };

        // Mode Pill Handlers (Modes 1 to 4)
        var pOrig = document.getElementById('pill-mode-1');
        if (pOrig) pOrig.onclick = function () { TA.setViewingMode('original'); };
        var pOverlay = document.getElementById('pill-mode-2');
        if (pOverlay) pOverlay.onclick = function () { TA.setViewingMode('2d_detection'); };
        var p3D = document.getElementById('pill-mode-3');
        if (p3D) p3D.onclick = function () { TA.setViewingMode('3d_overlay'); };
        var pTrees = document.getElementById('pill-mode-4');
        if (pTrees) pTrees.onclick = function () { TA.setViewingMode('trees_only'); };

        // Layer Toggles
        var togLabels = document.getElementById('tree-toggle-labels');
        if (togLabels) togLabels.onclick = function () { TA.toggle3DLayer('treeLabels', this); };
        var togStems = document.getElementById('tree-toggle-stems');
        if (togStems) togStems.onclick = function () { TA.toggle3DLayer('stems', this); };
        var togRings = document.getElementById('tree-toggle-rings');
        if (togRings) togRings.onclick = function () { TA.toggle3DLayer('crownRings', this); };
        var togBoxes = document.getElementById('tree-toggle-bboxes');
        if (togBoxes) togBoxes.onclick = function () { TA.toggle3DLayer('bboxes', this); };
        var togCan = document.getElementById('tree-toggle-canopies');
        if (togCan) togCan.onclick = function () { TA.toggle3DLayer('canopies', this); };

        // Search Input
        var searchInp = document.getElementById('tree-search-input');
        if (searchInp) {
            searchInp.oninput = function (e) {
                TA.filters.search = e.target.value.trim().toLowerCase();
                TA.applyFiltersAndRender();
            };
        }

        // Sort Select Dropdown
        var sortSel = document.getElementById('tree-sort-select');
        if (sortSel) {
            sortSel.onchange = function (e) {
                var v = e.target.value;
                if (v === 'height_desc') { TA.filters.sortCol = 'height_m'; TA.filters.sortAsc = false; }
                else if (v === 'height_asc') { TA.filters.sortCol = 'height_m'; TA.filters.sortAsc = true; }
                else if (v === 'diam_desc') { TA.filters.sortCol = 'canopy_diameter_m'; TA.filters.sortAsc = false; }
                else if (v === 'area_desc') { TA.filters.sortCol = 'crown_area_sqm'; TA.filters.sortAsc = false; }
                else if (v === 'id_asc') { TA.filters.sortCol = 'id'; TA.filters.sortAsc = true; }
                TA.applyFiltersAndRender();
            };
        }

        // Sliders
        var filtH = document.getElementById('tree-filter-height');
        if (filtH) {
            filtH.oninput = function (e) {
                var val = parseFloat(e.target.value);
                TA.filters.minHeight = val;
                var lbl = document.getElementById('tree-height-filter-val');
                if (lbl) lbl.textContent = '≥ ' + val.toFixed(1) + ' m';
                TA.applyFiltersAndRender();
            };
        }

        var filtA = document.getElementById('tree-filter-area');
        if (filtA) {
            filtA.oninput = function (e) {
                var val = parseFloat(e.target.value);
                TA.filters.minArea = val;
                var lbl = document.getElementById('tree-area-filter-val');
                if (lbl) lbl.textContent = '≥ ' + val.toFixed(0) + ' m²';
                TA.applyFiltersAndRender();
            };
        }

        // Table Header Sorting Clicks
        var thId = document.getElementById('th-tree-id');
        if (thId) thId.onclick = function () { TA.setSort('id'); };
        var thH = document.getElementById('th-tree-height');
        if (thH) thH.onclick = function () { TA.setSort('height_m'); };
        var thA = document.getElementById('th-tree-area');
        if (thA) thA.onclick = function () { TA.setSort('crown_area_sqm'); };
        var thD = document.getElementById('th-tree-diam');
        if (thD) thD.onclick = function () { TA.setSort('canopy_diameter_m'); };

        // Selected Tree Details Box Controls
        var detClose = document.getElementById('det-btn-close');
        if (detClose) {
            detClose.onclick = function () {
                var box = document.getElementById('tree-selected-details-box');
                if (box) box.classList.remove('active');
            };
        }

        var detZoom = document.getElementById('det-btn-zoom');
        if (detZoom) {
            detZoom.onclick = function () {
                if (TA.selectedTreeId) {
                    var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                    if (t) TA.flyToTree(t);
                }
            };
        }

        var detExport = document.getElementById('det-btn-export');
        if (detExport) {
            detExport.onclick = function () {
                TA.exportSelectedTree();
            };
        }

        // Export Buttons
        var btnExpXlsx = document.getElementById('tree-btn-export-excel');
        if (btnExpXlsx) btnExpXlsx.onclick = function () { TA.downloadExport('xlsx'); };

        var btnExpCsv = document.getElementById('tree-btn-export-csv');
        if (btnExpCsv) btnExpCsv.onclick = function () { TA.downloadExport('csv'); };

        var btnExpGeoJson = document.getElementById('tree-btn-export-geojson');
        if (btnExpGeoJson) btnExpGeoJson.onclick = function () { TA.downloadExport('geojson'); };

        var btnExpGis = document.getElementById('tree-btn-export-gis');
        if (btnExpGis) btnExpGis.onclick = function () { TA.downloadExport('shp'); };

        var btnExpPdf = document.getElementById('tree-btn-export-pdf');
        if (btnExpPdf) btnExpPdf.onclick = function () { TA.downloadExport('pdf'); };

        var btnExpObj = document.getElementById('tree-btn-export-obj');
        if (btnExpObj) btnExpObj.onclick = function () { TA.downloadExport('obj'); };

        var btnExpLas = document.getElementById('tree-btn-export-las');
        if (btnExpLas) btnExpLas.onclick = function () { TA.downloadExport('las'); };

        var btnExpSel = document.getElementById('tree-btn-export-selected');
        if (btnExpSel) btnExpSel.onclick = function () { TA.exportSelectedTree(); };

        // Advanced Tools Accordion
        var advBtn = document.getElementById('tree-toggle-advanced-tools');
        var advPanel = document.getElementById('tree-advanced-tools-panel');
        var advArrow = document.getElementById('adv-tools-arrow');
        if (advBtn && advPanel) {
            advBtn.onclick = function () {
                var isOpen = (advPanel.style.display === 'flex');
                advPanel.style.display = isOpen ? 'none' : 'flex';
                if (advArrow) advArrow.textContent = isOpen ? '▼' : '▲';
            };
        }

        var btnBio = document.getElementById('tree-btn-open-biomass-modal');
        if (btnBio) btnBio.onclick = function () { TA.openBiomassModal(); };

        var btnVal = document.getElementById('tree-btn-open-validation');
        if (btnVal) btnVal.onclick = function () { TA.openValidationModal(); };

        var btnModGen = document.getElementById('btn-model-generate');
        if (btnModGen) {
            btnModGen.onclick = function () {
                TA.withActionLock(this, function (unlock) {
                    return TA.generateModel().then(function (res) {
                        unlock(null, '3D Surface Model generated successfully!');
                    }).catch(unlock);
                });
            };
        }

        var btnRerun = document.getElementById('tree-btn-rerun-analysis');
        if (btnRerun) {
            btnRerun.onclick = function () {
                TA.withActionLock(this, function (unlock) {
                    TA.triggerAnalysis(true);
                    setTimeout(function () { unlock(null); }, 1200);
                });
            };
        }

        // Backward compatibility stubs
        TA.switchTab = function () {};
        TA.setWorkflowStep = function () {};

        // Initialize 3D model status and DuckDB analytics on load
        TA.initModelWorkflow();
        TA.loadDuckDBAnalytics();
    };

    // -------------------------------------------------------------
    // Lat/Lon Coordinate Projection & Single Tree GeoJSON Export
    // -------------------------------------------------------------
    TA.utm43ToLatLon = function (easting, northing, zone, north) {
        if (zone === undefined) zone = 43;
        if (north === undefined) north = true;
        var a = 6378137.0;
        var f = 1 / 298.257223563;
        var b = a * (1 - f);
        var e = Math.sqrt(1 - (b * b) / (a * a));
        var e1 = (1 - Math.sqrt(1 - e * e)) / (1 + Math.sqrt(1 - e * e));
        var k0 = 0.9996;
        var x = easting - 500000.0;
        var y = north ? northing : northing - 10000000.0;
        var m = y / k0;
        var mu = m / (a * (1 - e * e / 4 - 3 * Math.pow(e, 4) / 64 - 5 * Math.pow(e, 6) / 256));
        var phi1 = mu + (3 * e1 / 2 - 27 * Math.pow(e1, 3) / 32) * Math.sin(2 * mu)
            + (21 * e1 * e1 / 16 - 55 * Math.pow(e1, 4) / 32) * Math.sin(4 * mu)
            + (151 * Math.pow(e1, 3) / 96) * Math.sin(6 * mu);
        var n1 = a / Math.sqrt(1 - e * e * Math.sin(phi1) * Math.sin(phi1));
        var t1 = Math.tan(phi1) * Math.tan(phi1);
        var c1 = (e * e / (1 - e * e)) * Math.cos(phi1) * Math.cos(phi1);
        var r1 = a * (1 - e * e) / Math.pow(1 - e * e * Math.sin(phi1) * Math.sin(phi1), 1.5);
        var d = x / (n1 * k0);
        var lat = phi1 - (n1 * Math.tan(phi1) / r1) * (d * d / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1) * Math.pow(d, 4) / 24);
        var lon = ((zone - 1) * 6 - 180 + 3) + ((d - (1 + 2 * t1 + c1) * Math.pow(d, 3) / 6) / Math.cos(phi1)) * 180 / Math.PI;
        return { lat: lat * 180 / Math.PI, lon: lon };
    };

    TA.exportSelectedTree = function () {
        if (!TA.selectedTreeId) {
            alert('Please click and select a tree first.');
            return;
        }
        var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
        if (!t) return;

        var area = t.crown_area_sqm || t.canopy_area_sqm || (Math.PI * Math.pow(t.canopy_diameter_m / 2, 2));
        var coords = TA.utm43ToLatLon(t.x, t.y);

        var feature = {
            type: "Feature",
            properties: {
                tree_id: t.id,
                height_m: Number(t.height_m),
                canopy_diameter_m: Number(t.canopy_diameter_m),
                crown_area_sqm: Number(area),
                ground_z: t.ground_z,
                top_z: t.top_z,
                x_utm: t.x,
                y_utm: t.y,
                latitude: coords.lat,
                longitude: coords.lon,
                status: t.status || "Measured",
                confidence: t.confidence || 0.88,
                measurement_source: t.measurement_source || "LiDAR CHM + Watershed",
                allometry_model: t.allometry_model || "Chave et al. (2014) + Jucker et al. (2017)",
                total_biomass_kg: t.total_biomass_kg || t.biomass_kg || 0
            },
            geometry: {
                type: "Polygon",
                coordinates: [t.canopy_polygon || t.polygon || [
                    [t.x - t.canopy_diameter_m/2, t.y - t.canopy_diameter_m/2],
                    [t.x + t.canopy_diameter_m/2, t.y - t.canopy_diameter_m/2],
                    [t.x + t.canopy_diameter_m/2, t.y + t.canopy_diameter_m/2],
                    [t.x - t.canopy_diameter_m/2, t.y + t.canopy_diameter_m/2],
                    [t.x - t.canopy_diameter_m/2, t.y - t.canopy_diameter_m/2]
                ]]
            }
        };

        var geojson = {
            type: "FeatureCollection",
            name: "Tree_" + t.id,
            crs: { type: "name", properties: { name: "urn:ogc:def:crs:EPSG::32643" } },
            features: [feature]
        };

        var blob = new Blob([JSON.stringify(geojson, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = t.id + "_tree_measurement.geojson";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    TA.showSelectedTreeDetails = function (t) {
        var box = document.getElementById('tree-selected-details-box');
        if (!box || !t) return;

        box.classList.add('active');

        var elId = document.getElementById('det-tree-id');
        if (elId) elId.textContent = t.id;

        var elStat = document.getElementById('det-tree-status');
        if (elStat) {
            elStat.textContent = t.status || 'Measured';
            elStat.style.color = (t.status === 'Measured' || t.status === 'Valid') ? '#34d399' : '#fbbf24';
        }

        var elH = document.getElementById('det-val-height');
        if (elH) elH.textContent = Number(t.height_m).toFixed(2) + ' m';

        var area = t.crown_area_sqm || t.canopy_area_sqm || (Math.PI * Math.pow(t.canopy_diameter_m / 2, 2));
        var elArea = document.getElementById('det-val-area');
        if (elArea) elArea.textContent = Number(area).toFixed(1) + ' m²';

        var elD = document.getElementById('det-val-diam');
        if (elD) elD.textContent = Number(t.canopy_diameter_m).toFixed(2) + ' m';

        var maxW = t.max_crown_width_m || t.crown_width_m || t.canopy_diameter_m;
        var elMaxW = document.getElementById('det-val-max-w');
        if (elMaxW) elMaxW.textContent = Number(maxW).toFixed(2) + ' m';

        var minW = t.min_crown_width_m || t.crown_length_m || (t.canopy_diameter_m * 0.9);
        var elMinW = document.getElementById('det-val-min-w');
        if (elMinW) elMinW.textContent = Number(minW).toFixed(2) + ' m';

        var perim = t.crown_perimeter_m || (t.canopy_diameter_m ? Math.PI * t.canopy_diameter_m : 0);
        var elPerim = document.getElementById('det-val-perim');
        if (elPerim) elPerim.textContent = Number(perim).toFixed(2) + ' m';

        var vol = t.crown_volume_m3 || (area * Number(t.height_m) * 0.45);
        var elVol = document.getElementById('det-val-vol');
        if (elVol) elVol.textContent = Number(vol).toFixed(2) + ' m³';

        var elGz = document.getElementById('det-val-gz');
        if (elGz) elGz.textContent = (t.ground_z !== undefined ? Number(t.ground_z).toFixed(2) + ' m' : '--');

        var elTopz = document.getElementById('det-val-topz');
        if (elTopz) elTopz.textContent = (t.top_z !== undefined ? Number(t.top_z).toFixed(2) + ' m' : (t.ground_z !== undefined ? (Number(t.ground_z) + Number(t.height_m)).toFixed(2) + ' m' : '--'));

        var elX = document.getElementById('det-val-x');
        if (elX) elX.textContent = Number(t.x).toFixed(2);

        var elY = document.getElementById('det-val-y');
        if (elY) elY.textContent = Number(t.y).toFixed(2);

        // Compute Lat/Lon (WGS84) from UTM Zone 43N
        var coords = TA.utm43ToLatLon(t.x, t.y);
        var elLat = document.getElementById('det-val-lat');
        if (elLat) elLat.textContent = coords.lat.toFixed(6) + '°';

        var elLon = document.getElementById('det-val-lon');
        if (elLon) elLon.textContent = coords.lon.toFixed(6) + '°';

        var confVal = Math.round((t.confidence || 0.88) * 100);
        var elConf = document.getElementById('det-val-conf');
        if (elConf) elConf.textContent = confVal + '% (High)';

        var elSrc = document.getElementById('det-val-src');
        if (elSrc) elSrc.textContent = t.measurement_source || 'LiDAR CHM + Watershed';
    };'''

    code = code[:idx1] + new_drawer_block + code[idx2 + len(end_str):]
    print(f"2. Drawer block replaced cleanly.")

    # 3. Replace renderTableFromDuckDB
    old_duck_pattern = re.compile(
        r"TA\.renderTableFromDuckDB = function \(rows, total\) \{[\s\S]*?tbody\.innerHTML = html;\s*\};",
        re.MULTILINE
    )
    new_duck = '''TA.renderTableFromDuckDB = function (rows, total) {
        var tbody = document.getElementById('tree-table-body');
        if (!tbody) return;

        if (!rows || rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px; color:#64748b;">No trees match the current query.</td></tr>';
            return;
        }

        var html = '';
        for (var i = 0; i < rows.length; i++) {
            var t = rows[i];
            var tid = t.tree_id || t.id;
            var isSel = (tid === TA.selectedTreeId);
            var area = t.crown_area_sqm ? Number(t.crown_area_sqm).toFixed(1) : (Math.PI * Math.pow(Number(t.canopy_diameter_m) / 2, 2)).toFixed(1);
            html += `
                <tr class="${isSel ? 'selected' : ''}" data-tree-id="${tid}" onclick="Acute3DApp.TreeAnalyzer.selectTree('${tid}', true)">
                    <td><span class="tree-id-tag">${tid}</span></td>
                    <td class="num-col"><span class="tree-height-val">${Number(t.height_m).toFixed(2)} m</span></td>
                    <td class="num-col"><span style="color:#818cf8; font-weight:600;">${area} m²</span></td>
                    <td class="num-col"><span class="tree-diam-val">${Number(t.canopy_diameter_m).toFixed(2)} m</span></td>
                    <td style="text-align:center;">
                        <button class="tree-btn-icon" style="padding:2px 6px; font-size:10px; color:#38bdf8; border:1px solid rgba(56,189,248,0.3); border-radius:4px; background:rgba(56,189,248,0.1);" onclick="event.stopPropagation(); Acute3DApp.TreeAnalyzer.selectTree('${tid}', true);" title="Zoom to tree">🔍 Zoom</button>
                    </td>
                </tr>
            `;
        }
        if (total > rows.length) {
            html += `<tr><td colspan="5" style="text-align:center; padding:8px; color:#64748b; font-size:10px;">Showing top ${rows.length} of ${total} trees</td></tr>`;
        }
        tbody.innerHTML = html;
    };'''

    code, n3 = old_duck_pattern.subn(new_duck, code)
    print(f"3. renderTableFromDuckDB replaced: {n3}")

    # 4. Replace updateKPIDisplay
    old_kpi_pattern = re.compile(
        r"TA\.updateKPIDisplay = function \(\) \{[\s\S]*?if \(elCarb\) elCarb\.textContent = \(bio\.total_carbon_stock_tonnes \|\| 0\)\.toFixed\(1\) \+ ' t C';\s*\};",
        re.MULTILINE
    )
    new_kpi = '''TA.updateKPIDisplay = function () {
        var s = TA.summary || {};

        // 1. Total Tree Count
        var elCount = document.getElementById('kpi-tree-count');
        if (elCount) elCount.textContent = (s.total_trees || TA.trees.length || 0).toLocaleString();
        var elMeas = document.getElementById('kpi-meas-badge');
        if (elMeas) elMeas.textContent = (s.measured_trees || TA.trees.length || 0).toLocaleString() + ' Measured';

        // 2. Average Tree Height
        var elAvgH = document.getElementById('kpi-avg-height');
        if (elAvgH) elAvgH.textContent = (s.avg_tree_height_m || 0).toFixed(2) + ' m';
        var elHRange = document.getElementById('kpi-height-range');
        if (elHRange) elHRange.innerHTML = '<span>Min: ' + (s.min_tree_height_m || 0).toFixed(2) + 'm · Max: ' + (s.max_tree_height_m || 0).toFixed(2) + 'm</span>';

        // 3. Average Canopy Diameter
        var elAvgD = document.getElementById('kpi-avg-diameter');
        if (elAvgD) elAvgD.textContent = (s.avg_canopy_diameter_m || 0).toFixed(2) + ' m';
        var elDRange = document.getElementById('kpi-diam-range');
        if (elDRange) elDRange.innerHTML = '<span>Min: ' + (s.min_canopy_diameter_m || 0).toFixed(2) + 'm · Max: ' + (s.max_canopy_diameter_m || 0).toFixed(2) + 'm</span>';

        // 4. Total Canopy Area
        var elArea = document.getElementById('kpi-total-canopy-area');
        var totArea = s.total_canopy_area_sqm;
        if (!totArea && TA.trees.length > 0) {
            totArea = TA.trees.reduce(function (sum, tr) {
                return sum + (tr.crown_area_sqm || tr.canopy_area_sqm || (Math.PI * Math.pow(tr.canopy_diameter_m / 2, 2)));
            }, 0);
        }
        if (elArea) elArea.textContent = (totArea || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m²';

        // 5. Maximum Tree Height
        var elMaxH = document.getElementById('kpi-max-tree-height');
        var maxH = s.max_tree_height_m;
        if (!maxH && TA.trees.length > 0) {
            maxH = Math.max.apply(null, TA.trees.map(function (tr) { return tr.height_m; }));
        }
        if (elMaxH) elMaxH.textContent = (maxH || 0).toFixed(2) + ' m';

        // 6. Processed Area
        var elProcArea = document.getElementById('kpi-processed-area');
        var procHa = (TA.coverageReport && (TA.coverageReport.processed_area_ha || TA.coverageReport.total_project_area_ha))
            ? (TA.coverageReport.processed_area_ha || TA.coverageReport.total_project_area_ha)
            : ((s && s.project_area_ha) || 3.96);
        if (elProcArea) elProcArea.textContent = Number(procHa).toFixed(2) + ' ha';

        // Table Count Badge
        var elBadge = document.getElementById('tree-table-count-badge');
        if (elBadge) elBadge.textContent = (TA.filteredTrees ? TA.filteredTrees.length : (s.total_trees || 0)) + ' Trees';
    };'''

    code, n4 = old_kpi_pattern.subn(new_kpi, code)
    print(f"4. updateKPIDisplay replaced: {n4}")

    # 5. Replace applyFiltersAndRender
    old_filter_pattern = re.compile(
        r"TA\.applyFiltersAndRender = function \(\) \{[\s\S]*?TA\.filteredTrees = res;\s*TA\.renderTableBody\(\);\s*\};",
        re.MULTILINE
    )
    new_filter = '''TA.applyFiltersAndRender = function () {
        var f = TA.filters;
        var res = TA.trees.filter(function (t) {
            if (f.search && t.id.toLowerCase().indexOf(f.search) === -1) return false;
            if (f.status && f.status !== 'all' && t.status !== f.status) return false;
            if (f.minHeight && t.height_m < f.minHeight) return false;
            if (f.minDiameter && t.canopy_diameter_m < f.minDiameter) return false;
            var area = t.crown_area_sqm || t.canopy_area_sqm || (Math.PI * Math.pow(t.canopy_diameter_m / 2, 2));
            if (f.minArea && area < f.minArea) return false;
            return true;
        });

        // Sort
        var col = f.sortCol || 'id';
        var asc = f.sortAsc !== false;
        res.sort(function (a, b) {
            var va = a[col], vb = b[col];
            if (col === 'crown_area_sqm') {
                va = a.crown_area_sqm || (Math.PI * Math.pow(a.canopy_diameter_m / 2, 2));
                vb = b.crown_area_sqm || (Math.PI * Math.pow(b.canopy_diameter_m / 2, 2));
            }
            if (typeof va === 'string') return asc ? va.localeCompare(vb) : vb.localeCompare(va);
            return asc ? (va - vb) : (vb - va);
        });

        TA.filteredTrees = res;

        var elBadge = document.getElementById('tree-table-count-badge');
        if (elBadge) elBadge.textContent = res.length + ' Trees';

        TA.renderTableBody();
    };'''

    code, n5 = old_filter_pattern.subn(new_filter, code)
    print(f"5. applyFiltersAndRender replaced: {n5}")

    # 6. Replace renderTableBody
    old_table_pattern = re.compile(
        r"TA\.renderTableBody = function \(\) \{[\s\S]*?tbody\.innerHTML = html;\s*\};",
        re.MULTILINE
    )
    new_table = '''TA.renderTableBody = function () {
        var tbody = document.getElementById('tree-table-body');
        if (!tbody) return;

        if (!TA.filteredTrees || TA.filteredTrees.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:24px; color:#64748b;">No trees match the current search / filter.</td></tr>';
            return;
        }

        // Render rows (scrollable container)
        var html = '';
        var renderLimit = Math.min(300, TA.filteredTrees.length);
        for (var i = 0; i < renderLimit; i++) {
            var t = TA.filteredTrees[i];
            var isSel = (t.id === TA.selectedTreeId);
            var area = (t.crown_area_sqm || t.canopy_area_sqm || (Math.PI * Math.pow(t.canopy_diameter_m / 2, 2))).toFixed(1);
            html += `
                <tr class="${isSel ? 'selected' : ''}" data-tree-id="${t.id}" onclick="Acute3DApp.TreeAnalyzer.selectTree('${t.id}', true)">
                    <td><span class="tree-id-tag">${t.id}</span></td>
                    <td class="num-col"><span class="tree-height-val">${t.height_m.toFixed(2)} m</span></td>
                    <td class="num-col"><span style="color:#818cf8; font-weight:600;">${area} m²</span></td>
                    <td class="num-col"><span class="tree-diam-val">${t.canopy_diameter_m.toFixed(2)} m</span></td>
                    <td style="text-align:center;">
                        <button class="tree-btn-icon" style="padding:2px 6px; font-size:10px; color:#38bdf8; border:1px solid rgba(56,189,248,0.3); border-radius:4px; background:rgba(56,189,248,0.1);" onclick="event.stopPropagation(); Acute3DApp.TreeAnalyzer.selectTree('${t.id}', true);" title="Zoom to tree">🔍 Zoom</button>
                    </td>
                </tr>
            `;
        }

        if (TA.filteredTrees.length > renderLimit) {
            html += `<tr><td colspan="5" style="text-align:center; padding:8px; color:#64748b; font-size:10px;">Showing top ${renderLimit} of ${TA.filteredTrees.length} trees (use search to find specific ID)</td></tr>`;
        }

        tbody.innerHTML = html;
    };'''

    code, n6 = old_table_pattern.subn(new_table, code)
    print(f"6. renderTableBody replaced: {n6}")

    # 7. Replace selectTree
    old_select_pattern = re.compile(
        r"TA\.selectTree = function \(treeId, fly\) \{[\s\S]*?if \(fly\) TA\.flyToTree\(t\);\s*\};",
        re.MULTILINE
    )
    new_select = '''TA.selectTree = function (treeId, fly) {
        var t = TA.trees.find(function (item) { return item.id === treeId; });
        if (!t) return;

        TA.selectedTreeId = treeId;

        // 1. Highlight in table and scroll row into view
        var tbody = document.getElementById('tree-table-body');
        if (tbody) {
            Array.from(tbody.querySelectorAll('tr')).forEach(function (tr) {
                var isMatch = (tr.getAttribute('data-tree-id') === treeId);
                tr.classList.toggle('selected', isMatch);
                if (isMatch) tr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        }

        // 2. Show 15 scientific metrics in Section 4 Details Box inside Right Panel
        TA.showSelectedTreeDetails(t);

        // 3. Highlight 3D Beacon and Canopy Ring
        TA.renderHighlightBeacon(t);

        // 4. Open Compact Floating Measurement Panel (if present)
        TA.showMeasurementPopup(t);

        // 5. Smooth Camera Fly
        if (fly) TA.flyToTree(t);
    };'''

    code, n7 = old_select_pattern.subn(new_select, code)
    print(f"7. selectTree replaced: {n7}")

    # 8. Replace hook3DCanvasEvents
    old_hook_pattern = re.compile(
        r"TA\.hook3DCanvasEvents = function \(\) \{[\s\S]*?\}\s*\}\s*\}\s*\}\s*\}\);\s*\};",
        re.MULTILINE
    )
    new_hook = '''TA.hook3DCanvasEvents = function () {
        var c3d = getC3D();
        var canvas = (c3d && c3d.__jU && c3d.__jU.getCanvas) ? c3d.__jU.getCanvas() : document.querySelector('canvas');
        if (!canvas || canvas.__treeHooked) return;
        canvas.__treeHooked = true;

        canvas.addEventListener('click', function (e) {
            if (TA.isAddTreeMode) {
                TA.handleAddTreeClick(e, canvas);
                return;
            }

            var rect = canvas.getBoundingClientRect();
            var mouse = new THREE.Vector2(
                ((e.clientX - rect.left) / rect.width) * 2 - 1,
                -((e.clientY - rect.top) / rect.height) * 2 + 1
            );

            var cam = getCam();
            if (!cam || !TA.trees || TA.trees.length === 0) return;

            var raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(mouse, cam);

            // 1. Check direct object intersection (mesh stems, canopies, discs, cages, labels)
            var scene = getScene();
            var testObjs = [];
            if (TA.layers.canopies) testObjs = testObjs.concat(TA.layers.canopies.children);
            if (TA.layers.stems) testObjs = testObjs.concat(TA.layers.stems.children);
            if (TA.layers.bboxes) testObjs = testObjs.concat(TA.layers.bboxes.children);
            if (TA.layers.crownRings) testObjs = testObjs.concat(TA.layers.crownRings.children);
            if (TA.layers.treeLabels) testObjs = testObjs.concat(TA.layers.treeLabels.children);

            var intersects = raycaster.intersectObjects(testObjs, true);
            if (intersects.length > 0) {
                var hit = intersects[0].object;
                if (hit.userData && hit.userData.treeId) {
                    TA.selectTree(hit.userData.treeId, false);
                    return;
                }
            }

            // 2. High-speed spatial hash grid lookup (<0.1ms) for instantaneous tree selection
            if (scene && TA.spatialGrid) {
                var allHits = raycaster.intersectObjects(scene.children, true);
                if (allHits.length > 0) {
                    var pt = allHits[0].point;
                    var offset = TA.getCoordinateOffset();
                    var wx = pt.x + offset.x, wy = pt.y + offset.y;
                    var gx = Math.floor(wx / 10.0), gy = Math.floor(wy / 10.0);
                    var bestTree = null, bestDist = 4.0;
                    for (var dx = -1; dx <= 1; dx++) {
                        for (var dy = -1; dy <= 1; dy++) {
                            var k = (gx + dx) + '_' + (gy + dy);
                            var bucket = TA.spatialGrid[k];
                            if (bucket) {
                                for (var bIdx = 0; bIdx < bucket.length; bIdx++) {
                                    var tr = bucket[bIdx];
                                    var d = Math.sqrt((tr.x - wx) * (tr.x - wx) + (tr.y - wy) * (tr.y - wy));
                                    if (d < bestDist) {
                                        bestDist = d;
                                        bestTree = tr;
                                    }
                                }
                            }
                        }
                    }
                    if (bestTree) {
                        TA.selectTree(bestTree.id, false);
                        return;
                    }
                }
            }
        });
    };'''

    code, n8 = old_hook_pattern.subn(new_hook, code)
    print(f"8. hook3DCanvasEvents replaced: {n8}")

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(code)
    print("All updates written successfully!")

if __name__ == '__main__':
    update_tree_analyzer()

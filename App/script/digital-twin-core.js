/**
 * Phase 1 & 2: Digital Twin Foundation & Urban Inventory Workbench
 * Professional GIS workspace, CRS coordination (UTM 43N / WGS84), and layer orchestrator.
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};
    var DT = Acute3DApp.DigitalTwin = {
        crs: { epsg: 'EPSG:32643', name: 'WGS 84 / UTM zone 43N', origin: [548051, 3012698, 0] },
        project: { name: 'Smart_City_Digital_Twin', crs: 'EPSG:32643', modified: new Date().toISOString() },
        layers: [
            { id: 'mesh_prod3', name: '3D Photogrammetry Mesh (3MX)', type: 'mesh', visible: true, opacity: 1.0, count: '1.2M Tris' },
            { id: 'dtm_surface', name: 'Digital Terrain Model (DTM)', type: 'dtm', visible: true, opacity: 0.85, count: 'Raster DTM' },
            { id: 'pt_clouds', name: 'Airborne LiDAR Point Cloud', type: 'pointcloud', visible: false, opacity: 1.0, count: 'LAS/LAZ Chunk' },
            { id: 'cadastral', name: 'Cadastral Parcels & Infill', type: 'vector', visible: true, opacity: 0.9, count: 'GeoPackage' }
        ],
        activeMode: 'existing',
        activeTab: 'twin'
    };

    function getC3D() { return Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null; }
    function redraw() { var c = getC3D(); if (c) { if (c.updateCanvas) c.updateCanvas(); if (c._updateScene) c._updateScene(); } }

    DT.localToUTM = function (x, y, z) {
        var ox = DT.crs.origin[0], oy = DT.crs.origin[1], oz = DT.crs.origin[2];
        return { easting: (ox + (x || 0)).toFixed(2), northing: (oy + (y || 0)).toFixed(2), elevation: (oz + (z || 0)).toFixed(2) };
    };

    DT.saveProjectFile = function () {
        var projData = {
            version: '1.0.0', generator: 'CityPlanner3D-DigitalTwin',
            project: DT.project, crs: DT.crs, layers: DT.layers,
            cityAnalysisState: Acute3DApp.CityAnalysis ? {
                buildings: Acute3DApp.CityAnalysis.buildings, roads: Acute3DApp.CityAnalysis.roads, trees: Acute3DApp.CityAnalysis.trees
            } : null,
            timestamp: new Date().toISOString()
        };
        var blob = new Blob([JSON.stringify(projData, null, 2)], { type: 'application/json' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = DT.project.name + '_' + Date.now() + '.cityproj';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        DT.log('Project exported: ' + a.download, 'success');
    };

    DT.loadProjectFile = function (file) {
        var reader = new FileReader();
        reader.onload = function (e) {
            try {
                var d = JSON.parse(e.target.result);
                if (d.crs) DT.crs = d.crs;
                if (d.project) DT.project = d.project;
                if (d.layers) DT.layers = d.layers;
                DT.renderLayerStack(); DT.syncStatus();
                DT.log('Project loaded: ' + (d.project.name || 'Unnamed'), 'success');
            } catch (err) { DT.log('Failed to parse project file: ' + err.message, 'error'); }
        };
        reader.readAsText(file);
    };

    DT.log = function (msg, lvl) {
        var el = document.getElementById('dt-status-log');
        if (el) {
            var col = lvl === 'error' ? '#ef4444' : (lvl === 'success' ? '#10b981' : '#38bdf8');
            el.innerHTML = '<span style="color:' + col + ';">[' + (lvl || 'INFO').toUpperCase() + ']</span> ' + msg;
        }
    };

    DT.syncStatus = function (x, y, z) {
        var utm = DT.localToUTM(x || 0, y || 0, z || 0);
        var elE = document.getElementById('dt-coord-east'), elN = document.getElementById('dt-coord-north'), elZ = document.getElementById('dt-coord-elev');
        if (elE) elE.textContent = utm.easting + ' m E';
        if (elN) elN.textContent = utm.northing + ' m N';
        if (elZ) elZ.textContent = utm.elevation + ' m Z';
    };

    DT.setMode = function (mode) {
        DT.activeMode = mode;
        DT.log('Mode switched to: ' + mode.toUpperCase(), 'info');
    };

    DT.renderLayerStack = function () {
        var cont = document.getElementById('dt-layer-list'); if (!cont) return;
        cont.innerHTML = '';
        DT.layers.forEach(function (lyr, idx) {
            var d = document.createElement('div'); d.className = 'dt-layer-item' + (lyr.visible ? ' active' : '');
            d.innerHTML = `
                <div class="dt-layer-header">
                    <input type="checkbox" id="dt-chk-${lyr.id}" ${lyr.visible ? 'checked' : ''} class="dt-layer-chk">
                    <span class="dt-layer-name">${lyr.name}</span>
                    <span class="dt-layer-meta">${lyr.count}</span>
                </div>
                <div class="dt-layer-slider-box">
                    <small>Opacity:</small>
                    <input type="range" class="dt-layer-opacity" data-id="${lyr.id}" min="0.1" max="1.0" step="0.05" value="${lyr.opacity}">
                </div>`;
            cont.appendChild(d);
            var chk = d.querySelector('.dt-layer-chk'), sld = d.querySelector('.dt-layer-opacity');
            chk.addEventListener('change', function (e) { lyr.visible = e.target.checked; d.classList.toggle('active', lyr.visible); DT.applyLayerVisibility(lyr); });
            sld.addEventListener('input', function (e) { lyr.opacity = parseFloat(e.target.value); DT.applyLayerOpacity(lyr); });
        });
    };

    DT.applyLayerVisibility = function (lyr) {
        var c = getC3D(); if (!c) return;
        if (lyr.id === 'mesh_prod3') {
            if (c.__kD) c.__kD.traverse(function (o) { if (o instanceof THREE.Mesh && !o.__isCustomExtension && !o.__feature) o.visible = lyr.visible; });
            redraw();
        }
    };

    DT.applyLayerOpacity = function (lyr) {
        var c = getC3D(); if (!c) return;
        if (lyr.id === 'mesh_prod3' && c.__kD) {
            c.__kD.traverse(function (o) {
                if (o instanceof THREE.Mesh && o.material && !o.__isCustomExtension && !o.__feature) {
                    o.material.transparent = lyr.opacity < 0.99; o.material.opacity = lyr.opacity;
                }
            });
            redraw();
        }
    };

    // --- Desktop GIS Workbench UI Layout Builder ---
    DT.initShellUI = function () {
        if (document.getElementById('dt-desktop-shell')) return;
        var shell = document.createElement('div'); shell.id = 'dt-desktop-shell'; shell.className = 'dt-desktop-shell';
        shell.innerHTML = `
            <!-- Floating Collapsible Toolbox Drawer -->
            <div id="dt-panel-drawer" class="dt-panel-drawer">
                <div class="dt-drawer-header"><strong id="dt-drawer-title">Digital Twin Layers</strong><button id="dt-drawer-close" class="dt-close-btn">&times;</button></div>
                <div id="dt-drawer-body" class="dt-drawer-body">
                    <div id="dt-pane-layers" class="dt-drawer-pane active"><div id="dt-layer-list"></div></div>
                    <div id="dt-pane-analysis" class="dt-drawer-pane">
                        <div class="dt-kpi-grid">
                            <div class="dt-kpi-card"><span class="dt-kpi-title">Built Footprints</span><span class="dt-kpi-val" id="dt-kpi-bld-val">0 m²</span><span class="dt-kpi-sub" id="dt-kpi-bld-sub">0 Detected Bldgs</span></div>
                            <div class="dt-kpi-card"><span class="dt-kpi-title">Road Corridors</span><span class="dt-kpi-val" id="dt-kpi-rd-val">0 m</span><span class="dt-kpi-sub" id="dt-kpi-rd-sub">Unclassified</span></div>
                            <div class="dt-kpi-card"><span class="dt-kpi-title">Tree Canopies</span><span class="dt-kpi-val" id="dt-kpi-tr-val">0 m²</span><span class="dt-kpi-sub" id="dt-kpi-tr-sub">0% Green Cover</span></div>
                            <div class="dt-kpi-card"><span class="dt-kpi-title">Waterlogging</span><span class="dt-kpi-val" id="dt-kpi-wt-val" style="color:#06b6d4;">0 Basins</span><span class="dt-kpi-sub" id="dt-kpi-wt-sub">Low Risk</span></div>
                        </div>
                        <div class="dt-section-label">Layer Overlays:</div>
                        <div class="dt-overlay-grid">
                            <button class="dt-overlay-chip" id="dt-lyr-bld" onclick="Acute3DApp.CityAnalysis.toggleLayer('buildings', this)">🏛️ Buildings</button>
                            <button class="dt-overlay-chip" id="dt-lyr-rd" onclick="Acute3DApp.CityAnalysis.toggleLayer('roads', this)">🛣️ Roads</button>
                            <button class="dt-overlay-chip" id="dt-lyr-tr" onclick="Acute3DApp.CityAnalysis.toggleLayer('trees', this)">🌳 Canopies</button>
                            <button class="dt-overlay-chip" id="dt-lyr-wt" onclick="Acute3DApp.CityAnalysis.toggleLayer('water', this)">💧 Drainage</button>
                        </div>
                        <div id="dt-feat-detail"></div>
                        <div class="dt-section-label">Extracted Features:</div>
                        <div id="dt-inventory-list"></div>
                    </div>
                </div>
            </div>

            <!-- Bottom GIS Status Tray -->
            <footer class="dt-bottom-tray">
                <div class="dt-tray-section dt-status-log-box" id="dt-status-log"><span>[OK]</span> Existing City Analysis Ready</div>
                <div class="dt-tray-section dt-coords-bar">
                    <span class="dt-coord-item">E: <strong id="dt-coord-east">548,051.00 m</strong></span>
                    <span class="dt-coord-item">N: <strong id="dt-coord-north">3,012,698.00 m</strong></span>
                    <span class="dt-coord-item">Elev: <strong id="dt-coord-elev">0.00 m</strong></span>
                    <span class="dt-coord-item dt-crs-chip">EPSG:32643</span>
                </div>
            </footer>`;
        document.body.appendChild(shell);
        DT.bindEvents(); DT.renderLayerStack();
    };

    DT.bindEvents = function () {
        var on = function (id, ev, fn) { var el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
        on('dt-btn-save-proj', 'click', DT.saveProjectFile);
        var fIn = document.getElementById('dt-file-input-proj');
        if (fIn) fIn.addEventListener('change', function (e) { if (e.target.files[0]) DT.loadProjectFile(e.target.files[0]); });

        on('dt-drawer-close', 'click', function () {
            var d = document.getElementById('dt-panel-drawer'); if (d) d.classList.remove('visible');
            var btnAnalysis = document.getElementById('ac-btn-city-analysis');
            if (btnAnalysis) btnAnalysis.classList.remove('active');
        });
    };

    Acute3DApp.openAnalysis = function () {
        var drawer = document.getElementById('dt-panel-drawer');
        if (!drawer) return;
        drawer.classList.add('visible');
        document.querySelectorAll('.dt-drawer-pane').forEach(function (p) { p.classList.remove('active'); });
        var p = document.getElementById('dt-pane-analysis');
        if (p) p.classList.add('active');
        var t = document.getElementById('dt-drawer-title');
        if (t) t.textContent = 'Existing City Analysis';
        var btnAnalysis = document.getElementById('ac-btn-city-analysis');
        if (btnAnalysis) btnAnalysis.classList.add('active');

        if (Acute3DApp.CityAnalysis) {
            var curScName = (Acute3DApp.state && Acute3DApp.state.currentSceneName) || 'Production_3';
            if (Acute3DApp.CityAnalysis.currentDataset !== curScName) {
                var isPointCloud = !!(Acute3DApp.state && Acute3DApp.state.currentPointCloud);
                if (isPointCloud) {
                    Acute3DApp.CityAnalysis.onDatasetLoaded('las', curScName, Acute3DApp.state.currentPointCloud);
                } else {
                    Acute3DApp.CityAnalysis.onDatasetLoaded('3mx', curScName, null);
                }
            } else if (Acute3DApp.CityAnalysis.renderInventoryList) {
                Acute3DApp.CityAnalysis.renderInventoryList();
            }
        }
    };

    Acute3DApp.toggleAnalysis = function () {
        var drawer = document.getElementById('dt-panel-drawer');
        if (!drawer) return;
        if (drawer.classList.contains('visible')) {
            drawer.classList.remove('visible');
            var btnAnalysis = document.getElementById('ac-btn-city-analysis');
            if (btnAnalysis) btnAnalysis.classList.remove('active');
        } else {
            Acute3DApp.openAnalysis();
        }
    };

    if (document.readyState === 'complete' || document.readyState === 'interactive') { setTimeout(DT.initShellUI, 700); }
    else { window.addEventListener('DOMContentLoaded', function () { setTimeout(DT.initShellUI, 700); }); }
})(window);

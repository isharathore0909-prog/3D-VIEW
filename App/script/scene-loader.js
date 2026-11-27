/**
 * 3D Scene Loading & Rendering Engine
 * Integrates Acute3D LOD trees, dynamic .3mxb streaming, and Three.js geometry
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};

    Acute3DApp.state = Acute3DApp.state || {
        currentSceneName: 'Production_3',
        currentScenePath: '../Scene/Production_3.3mx',
        configuredScenes: [],
        isLoading: false,
        custom3DMesh: null
    };

    // Canvas & Controls accessors
    Acute3DApp.getCanvas3D = function () {
        if (!window.qx || !qx.core || !qx.core.Init) return null;
        var app = qx.core.Init.getApplication();
        if (!app) return null;
        if (app.__fW && app.__fW instanceof acute3d.page.Canvas3D) return app.__fW;
        for (var k in app) {
            if (app[k] && app[k] instanceof acute3d.page.Canvas3D) return app[k];
        }
        return null;
    };

    Acute3DApp.getControls = function (c3d) {
        if (!c3d) return null;
        if (c3d.__kH) return c3d.__kH;
        for (var k in c3d) {
            if (c3d[k] && c3d[k].target && typeof c3d[k].update === 'function') return c3d[k];
        }
        return null;
    };

    Acute3DApp.getCamera = function (c3d) {
        if (!c3d) return null;
        if (c3d.__kz) return c3d.__kz;
        for (var k in c3d) {
            if (c3d[k] && c3d[k].position && typeof c3d[k].lookAt === 'function') return c3d[k];
        }
        return null;
    };

    Acute3DApp.parseScenePath = function (path) {
        path = (path || '').trim().replace(/\\/g, '/');
        var idx = path.lastIndexOf('/');
        return {
            folder: idx > -1 ? path.slice(0, idx + 1) : '',
            file: idx > -1 ? path.slice(idx + 1) : path
        };
    };

    Acute3DApp.clearCurrentModels = function (c3d) {
        if (!c3d) return;
        if (c3d.ac3dPLOD) {
            try {
                if (typeof c3d.ac3dPLOD.unload === 'function') c3d.ac3dPLOD.unload();
            } catch (e) {
                console.warn(e);
            }
            if (c3d.__kD) c3d.__kD.remove(c3d.ac3dPLOD);
            c3d.ac3dPLOD = null;
        }
        if (Acute3DApp.state.custom3DMesh && c3d.__kD) {
            c3d.__kD.remove(Acute3DApp.state.custom3DMesh);
            Acute3DApp.state.custom3DMesh = null;
        }
        if (Acute3DApp.CityAnalysis && typeof Acute3DApp.CityAnalysis.clear === 'function') {
            Acute3DApp.CityAnalysis.clear();
        }
        if (Acute3DApp.TreeAnalyzer && typeof Acute3DApp.TreeAnalyzer.clear3DLayers === 'function') {
            try {
                Acute3DApp.TreeAnalyzer.clear3DLayers();
            } catch (e) {
                console.warn('[SceneLoader] Error clearing tree layers:', e);
            }
        }
    };

    // Load Three.js standard geometry (OBJ, STL, PLY)
    Acute3DApp.loadGenericGeometry = function (geom, name, format) {
        var c3d = Acute3DApp.getCanvas3D();
        if (!c3d || !c3d.__kD) return;

        Acute3DApp.clearCurrentModels(c3d);
        geom.computeBoundingBox();
        geom.computeVertexNormals();

        var mat = new THREE.MeshPhongMaterial({
            color: 0x77b91b,
            specular: 0x333333,
            shininess: 30,
            side: THREE.DoubleSide
        });

        var mesh = new THREE.Mesh(geom, mat);
        Acute3DApp.state.custom3DMesh = mesh;
        c3d.__kD.add(mesh);

        // Frame camera
        var center = geom.boundingBox.center();
        var size = geom.boundingBox.size();
        var maxDim = Math.max(size.x, Math.max(size.y, size.z)) || 100;

        if (c3d.__kH && c3d.__kz) {
            c3d.__kH.target.copy(center);
            c3d.__kz.position.set(center.x, center.y - maxDim * 1.8, center.z + maxDim * 1.2);
            c3d.__kz.lookAt(center);
            c3d.__kH.update();
        }

        c3d.updateCanvas();
        Acute3DApp.state.currentSceneName = name;
        if (Acute3DApp.updateDatasetBadge) Acute3DApp.updateDatasetBadge(name);
        if (Acute3DApp.addRecentScene) Acute3DApp.addRecentScene(name, name + ' (Local)', format);
        if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast('Loaded ' + format + ': ' + name);
        if (Acute3DApp.CityAnalysis && typeof Acute3DApp.CityAnalysis.onDatasetLoaded === 'function') {
            Acute3DApp.CityAnalysis.onDatasetLoaded('mesh', name, geom);
        }
    };

    // Dynamic .3mxb LOD Loader
    Acute3DApp.load3mxbDynamic = function (tilePath, alias) {
        var c3d = Acute3DApp.getCanvas3D();
        if (!c3d || !c3d.__kD || !window.AC3D) return;

        var cleanPath = tilePath.replace(/\\/g, '/');
        var fileName = cleanPath.split('/').pop();
        var modelName = alias || fileName.replace(/\.3mxb$/i, '');

        if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Loading ' + modelName + '...');
        if (Acute3DApp.closeModal) Acute3DApp.closeModal();

        Acute3DApp.clearCurrentModels(c3d);

        var relativeRoot = cleanPath.indexOf('Scene/') > -1
            ? cleanPath.slice(cleanPath.indexOf('Scene/') + 'Scene/'.length)
            : cleanPath.indexOf('Data/') > -1 ? cleanPath.slice(cleanPath.indexOf('Data/')) : 'Data/' + fileName;

        // Clean any malformed .3mxb/ path segments
        relativeRoot = relativeRoot.replace(/\.3mxb\//gi, '/');

        // Ensure subfolder is present if tile lives in a subfolder
        if (fileName.indexOf('Tile_') === 0) {
            var baseTile = fileName.replace(/\.3mxb$/i, '').split('_L')[0];
            if (relativeRoot.indexOf(baseTile + '/') === -1) {
                relativeRoot = 'Data/' + baseTile + '/' + fileName;
            }
        }

        var virtualScene = {
            "3mxVersion": 1,
            "name": modelName,
            "sceneOptions": [{"navigationMode": "ORBIT"}],
            "layers": [{
                "type": "meshPyramid",
                "id": "mesh_dyn",
                "name": modelName,
                "SRS": "PROJCS[\"WGS 84 / UTM zone 43N\",GEOGCS[\"WGS 84\",DATUM[\"WGS_1984\",SPHEROID[\"WGS 84\",6378137,298.257223563,AUTHORITY[\"EPSG\",\"7030\"]],AUTHORITY[\"EPSG\",\"6326\"]],PRIMEM[\"Greenwich\",0,AUTHORITY[\"EPSG\",\"8901\"]],UNIT[\"degree\",0.0174532925199433,AUTHORITY[\"EPSG\",\"9122\"]],AUTHORITY[\"EPSG\",\"4326\"]],PROJECTION[\"Transverse_Mercator\"],PARAMETER[\"latitude_of_origin\",0],PARAMETER[\"central_meridian\",75],PARAMETER[\"scale_factor\",0.9996],PARAMETER[\"false_easting\",500000],PARAMETER[\"false_northing\",0],UNIT[\"metre\",1,AUTHORITY[\"EPSG\",\"9001\"]],AXIS[\"Easting\",EAST],AXIS[\"Northing\",NORTH],AUTHORITY[\"EPSG\",\"32643\"]]",
                "SRSOrigin": [548051, 3012698, 0],
                "root": relativeRoot
            }]
        };

        c3d.__kf = fileName;
        c3d.__ke = '../Scene/';
        c3d.__kg = modelName;

        c3d.ac3dPLOD = new AC3D.Ac3dROOT(c3d.__kf, c3d.__ke, c3d);
        var isMobile = qx.core.Environment.get("device.type").indexOf("mobile") >= 0;
        c3d.ac3dPLOD.updateMaxTexture(c3d.__jV || window.innerWidth, c3d.__jW || window.innerHeight, isMobile);
        c3d.ac3dPLOD.setDebugVerbose(false);
        c3d.__kD.add(c3d.ac3dPLOD);

        c3d.ac3dPLOD.loaderROOT = new AC3D.JSONLoader();
        c3d.ac3dPLOD.loaderROOT.parse(virtualScene, c3d.ac3dPLOD);
        c3d.ac3dPLOD.sceneIsLoaded = true;
        AC3D.workerManager.load();

        Acute3DApp.state.currentSceneName = modelName;
        Acute3DApp.state.currentScenePath = cleanPath;
        if (Acute3DApp.updateDatasetBadge) Acute3DApp.updateDatasetBadge(modelName);
        if (Acute3DApp.addRecentScene) Acute3DApp.addRecentScene(modelName, cleanPath, '.3mxb Tile');

        setTimeout(function () {
            if (typeof c3d.updateCameraPosition === 'function') c3d.updateCameraPosition();
            c3d.updateCanvas();
            if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast('Loaded: ' + modelName);
            if (Acute3DApp.CityAnalysis && typeof Acute3DApp.CityAnalysis.onDatasetLoaded === 'function') {
                Acute3DApp.CityAnalysis.onDatasetLoaded('3mx', modelName, c3d.ac3dPLOD);
            }
        }, 500);
    };

    // Master scene loader
    Acute3DApp.loadScene = function (scenePath, alias, forceReload) {
        var c3d = Acute3DApp.getCanvas3D();
        var parsed = Acute3DApp.parseScenePath(scenePath);
        var ext = (parsed.file.split('.').pop() || '').toLowerCase();
        var name = alias || parsed.file.replace(/\.[^/.]+$/, '');

        if (!parsed.file) return;
        if (ext === '3mxb') return Acute3DApp.load3mxbDynamic(scenePath, name);
        if (ext === 'las' || ext === 'laz') {
            Acute3DApp.state.isLoading = true;
            Acute3DApp.state.currentScenePath = scenePath;
            Acute3DApp.state.currentSceneName = name;
            if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Loading ' + name + '...');
            if (Acute3DApp.closeModal) Acute3DApp.closeModal();
            var xhr = new XMLHttpRequest();
            xhr.open('GET', scenePath, true);
            xhr.responseType = 'arraybuffer';
            xhr.onload = function () {
                Acute3DApp.state.isLoading = false;
                if (xhr.status === 200 || xhr.status === 0) {
                    if (Acute3DApp.loadPointCloud) {
                        Acute3DApp.loadPointCloud(xhr.response, name, scenePath);
                    }
                } else {
                    if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Failed to load ' + scenePath, true);
                }
            };
            xhr.onerror = function () {
                Acute3DApp.state.isLoading = false;
                if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Network error loading ' + scenePath, true);
            };
            xhr.send();
            return;
        }

        Acute3DApp.state.isLoading = true;
        if (Acute3DApp.showLoadingToast) Acute3DApp.showLoadingToast('Loading ' + name + '...');
        if (Acute3DApp.closeModal) Acute3DApp.closeModal();

        if (forceReload || !c3d || !c3d.__kD || !window.AC3D) {
            if (Acute3DApp.addRecentScene) Acute3DApp.addRecentScene(name, scenePath, '.' + ext);
            window.location.href = window.location.pathname + '?scene=' + encodeURIComponent(alias || scenePath) + '#/canvas';
            return;
        }

        try {
            Acute3DApp.clearCurrentModels(c3d);
            c3d.__kf = parsed.file;
            c3d.__ke = parsed.folder;
            c3d.__kg = name;

            c3d.ac3dPLOD = new AC3D.Ac3dROOT(c3d.__kf, c3d.__ke, c3d);
            var isMobile = qx.core.Environment.get("device.type").indexOf("mobile") >= 0;
            c3d.ac3dPLOD.updateMaxTexture(c3d.__jV || window.innerWidth, c3d.__jW || window.innerHeight, isMobile);
            c3d.__kD.add(c3d.ac3dPLOD);

            c3d.ac3dPLOD.load(
                function (kF) {
                    Acute3DApp.state.isLoading = false;
                    Acute3DApp.state.currentSceneName = name;
                    Acute3DApp.state.currentScenePath = scenePath;
                    if (Acute3DApp.updateDatasetBadge) Acute3DApp.updateDatasetBadge(name);
                    if (Acute3DApp.addRecentScene) Acute3DApp.addRecentScene(name, scenePath, '.' + ext);
                    if (c3d._updateSceneData) c3d._updateSceneData(kF);
                    if (c3d.updateCameraPosition) c3d.updateCameraPosition();
                    c3d.updateCanvas();
                    if (history.replaceState) {
                        history.replaceState(null, '', window.location.pathname + '?scene=' + encodeURIComponent(alias || scenePath) + window.location.hash);
                    }
                    if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast('Loaded: ' + name);
                    if (Acute3DApp.CityAnalysis && typeof Acute3DApp.CityAnalysis.onDatasetLoaded === 'function') {
                        Acute3DApp.CityAnalysis.onDatasetLoaded('3mx', name, null);
                    }
                },
                function (err) {
                    Acute3DApp.state.isLoading = false;
                    window.location.href = window.location.pathname + '?scene=' + encodeURIComponent(alias || scenePath) + '#/canvas';
                }
            );
            c3d.updateCanvas();
        } catch (e) {
            window.location.href = window.location.pathname + '?scene=' + encodeURIComponent(alias || scenePath) + '#/canvas';
        }
    };

})(window);


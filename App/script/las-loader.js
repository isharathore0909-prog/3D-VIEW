/**
 * LAS 1.0–1.4 & LAZ Point Cloud Loader for Acute3D Viewer
 * Supports:
 *   - Automatic metric georeferencing (converts lat/long degrees to meters on the fly)
 *   - Point Formats 0, 1, 2, 3, 6, 7, 8
 *   - Automatic LAZ / LASzip decompression handling
 *   - Aerial Photogrammetry RGB coloring with auto-contrast stretch
 *   - ASPRS Standard Classification coloring
 *   - Hypsometric Elevation (Z) tint coloring
 *   - Interactive color mode switching (RGB / Classification / Elevation)
 *   - Point size adjustment
 *   - High-fidelity 3D camera framing
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};

    // -------------------------------------------------------------------------
    // ASPRS Standard Classification Colors
    // -------------------------------------------------------------------------
    var CLASSIFICATION_COLORS = {
        0:  { r: 0.65, g: 0.68, b: 0.72, label: 'Never Classified', hex: '#a0aec0' },
        1:  { r: 0.75, g: 0.78, b: 0.82, label: 'Unassigned',       hex: '#cbd5e0' },
        2:  { r: 0.72, g: 0.58, b: 0.42, label: 'Ground',           hex: '#b8946b' },
        3:  { r: 0.38, g: 0.82, b: 0.50, label: 'Low Vegetation',   hex: '#60d180' },
        4:  { r: 0.22, g: 0.70, b: 0.40, label: 'Med Vegetation',   hex: '#38b366' },
        5:  { r: 0.12, g: 0.48, b: 0.28, label: 'High Vegetation',  hex: '#1e7a47' },
        6:  { r: 0.95, g: 0.52, b: 0.18, label: 'Building',         hex: '#f2842e' },
        7:  { r: 0.92, g: 0.25, b: 0.25, label: 'Low Point / Noise',hex: '#ea4040' },
        8:  { r: 0.65, g: 0.45, b: 0.92, label: 'Model Key',        hex: '#a673eb' },
        9:  { r: 0.18, g: 0.54, b: 0.88, label: 'Water',            hex: '#2e8ae0' },
        10: { r: 0.45, g: 0.75, b: 0.90, label: 'Rail',             hex: '#73bfe6' },
        11: { r: 0.55, g: 0.55, b: 0.55, label: 'Road Surface',     hex: '#8c8c8c' },
        12: { r: 0.85, g: 0.85, b: 0.30, label: 'Overlap',          hex: '#d9d94d' }
    };

    function classColor(cls) {
        return CLASSIFICATION_COLORS[cls] || { r: 0.55, g: 0.60, b: 0.65, label: 'Class ' + cls, hex: '#8c99a6' };
    }

    // -------------------------------------------------------------------------
    // Elevation (Hypsometric) Color Ramp: Blue -> Cyan -> Green -> Yellow -> Red
    // -------------------------------------------------------------------------
    function elevationColor(normZ) {
        normZ = Math.max(0.0, Math.min(1.0, normZ));
        var r = 0, g = 0, b = 0;
        if (normZ < 0.25) {
            var t = normZ / 0.25;
            r = 0.1; g = 0.2 + 0.6 * t; b = 0.85;
        } else if (normZ < 0.5) {
            var t = (normZ - 0.25) / 0.25;
            r = 0.1 + 0.3 * t; g = 0.8; b = 0.85 - 0.65 * t;
        } else if (normZ < 0.75) {
            var t = (normZ - 0.5) / 0.25;
            r = 0.4 + 0.55 * t; g = 0.8; b = 0.2 - 0.15 * t;
        } else {
            var t = (normZ - 0.75) / 0.25;
            r = 0.95; g = 0.8 - 0.65 * t; b = 0.05;
        }
        return { r: r, g: g, b: b };
    }

    // -------------------------------------------------------------------------
    // Header Parser
    // -------------------------------------------------------------------------
    function parseLASHeader(dv) {
        var sig = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
        if (sig !== 'LASF') {
            throw new Error('Not a valid LAS file: signature is "' + sig + '" (expected "LASF")');
        }

        var vMajor = dv.getUint8(24);
        var vMinor = dv.getUint8(25);
        var pointFormat = dv.getUint8(104);
        var pointRecLen = dv.getUint16(105, true);
        var numPoints   = dv.getUint32(107, true);
        var offsetToPoints = dv.getUint32(96, true);

        // LAS 1.4 64-bit point count support
        if (vMajor === 1 && vMinor >= 4 && numPoints === 0 && dv.byteLength >= 255) {
            var lo = dv.getUint32(247, true);
            var hi = dv.getUint32(251, true);
            numPoints = lo + hi * 4294967296;
        }

        var xScale = dv.getFloat64(131, true);
        var yScale = dv.getFloat64(139, true);
        var zScale = dv.getFloat64(147, true);

        var xOffset = dv.getFloat64(155, true);
        var yOffset = dv.getFloat64(163, true);
        var zOffset = dv.getFloat64(171, true);

        var maxX = dv.getFloat64(179, true);
        var minX = dv.getFloat64(187, true);
        var maxY = dv.getFloat64(195, true);
        var minY = dv.getFloat64(203, true);
        var maxZ = dv.getFloat64(211, true);
        var minZ = dv.getFloat64(219, true);

        return {
            version: vMajor + '.' + vMinor,
            pointFormat: pointFormat,
            pointRecLen: pointRecLen,
            numPoints: numPoints,
            offsetToPoints: offsetToPoints,
            xScale: xScale, yScale: yScale, zScale: zScale,
            xOffset: xOffset, yOffset: yOffset, zOffset: zOffset,
            minX: minX, maxX: maxX,
            minY: minY, maxY: maxY,
            minZ: minZ, maxZ: maxZ
        };
    }

    // -------------------------------------------------------------------------
    // VLR SRS Reader
    // -------------------------------------------------------------------------
    function readSRSFromVLRs(dv, hdr) {
        var numVLRs = dv.getUint32(100, true);
        var pos = 375;
        var srs = '';

        for (var i = 0; i < numVLRs && pos + 54 <= hdr.offsetToPoints; i++) {
            var userId = '';
            for (var u = 0; u < 16; u++) {
                var c = dv.getUint8(pos + 2 + u);
                if (c > 0) userId += String.fromCharCode(c);
            }
            var recordId  = dv.getUint16(pos + 18, true);
            var recLength = dv.getUint16(pos + 20, true);
            var dataStart = pos + 54;

            if ((userId === 'LASF_Projection') && (recordId === 2112 || recordId === 34737)) {
                try {
                    var bytes = new Uint8Array(dv.buffer, dataStart, recLength);
                    srs = new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
                    if (srs.length > 0) break;
                } catch (e) {}
            }
            pos = dataStart + recLength;
        }
        return srs;
    }

    // -------------------------------------------------------------------------
    // Main parse function -> THREE.Geometry with multi-color sets
    // -------------------------------------------------------------------------
    Acute3DApp.parseLAS = function (buffer, name) {
        var dv  = new DataView(buffer);
        var hdr = parseLASHeader(dv);
        var srs = readSRSFromVLRs(dv, hdr);

        var total     = hdr.numPoints;
        var recLen    = hdr.pointRecLen;
        var dataStart = hdr.offsetToPoints;
        var baseFmt   = hdr.pointFormat & 0x3F;

        // Subsample if necessary to maintain fluid 60fps WebGL rendering
        var MAX_POINTS = 1600000;
        var step = (total > MAX_POINTS) ? Math.ceil(total / MAX_POINTS) : 1;
        var kept = Math.floor(total / step);

        var positions    = new Float32Array(kept * 3);
        var classColors  = new Float32Array(kept * 3);
        var rgbColors    = new Float32Array(kept * 3);
        var elevColors   = new Float32Array(kept * 3);

        // Center cloud at local origin to eliminate single-precision float jitter
        var cx = (hdr.minX + hdr.maxX) * 0.5;
        var cy = (hdr.minY + hdr.maxY) * 0.5;
        var cz = (hdr.minZ + hdr.maxZ) * 0.5;
        var zDelta = Math.max(1.0, hdr.maxZ - hdr.minZ);

        // Check if coordinates are in geographic degrees (WGS84 lat/long)
        var isDegrees = (Math.abs(hdr.minX) <= 180 && Math.abs(hdr.maxX) <= 180 &&
                         Math.abs(hdr.minY) <= 90  && Math.abs(hdr.maxY) <= 90 &&
                         (hdr.maxX - hdr.minX) < 1.0 && (hdr.maxY - hdr.minY) < 1.0);

        var latScale = isDegrees ? 111320.0 : 1.0;
        var lonScale = isDegrees ? 111320.0 * Math.cos(cy * Math.PI / 180.0) : 1.0;

        var clsOff = (baseFmt >= 6) ? 16 : 15;
        var hasRGB = (baseFmt === 2 || baseFmt === 3 || baseFmt === 5 || baseFmt === 7 || baseFmt === 8 || baseFmt === 10);
        var rgbOff = (baseFmt >= 6) ? 30 : (recLen >= 54 ? 36 : 28);

        // First pass: find max RGB for contrast normalization
        var maxRGB = 0;
        if (hasRGB) {
            for (var pi = 0; pi < total && pi < 30000; pi += step) {
                var bpos = dataStart + pi * recLen;
                if (bpos + rgbOff + 6 <= buffer.byteLength) {
                    var r16 = dv.getUint16(bpos + rgbOff, true);
                    var g16 = dv.getUint16(bpos + rgbOff + 2, true);
                    var b16 = dv.getUint16(bpos + rgbOff + 4, true);
                    if (r16 > maxRGB) maxRGB = r16;
                    if (g16 > maxRGB) maxRGB = g16;
                    if (b16 > maxRGB) maxRGB = b16;
                }
            }
        }
        var rgbScale = maxRGB > 255 ? (maxRGB > 32768 ? 65535.0 : Math.max(maxRGB, 4095.0)) : 255.0;

        var idx = 0;
        var hasValidRGB = false;
        var bldPts = [];
        var vegCount = 0;
        var groundCount = 0;
        var waterCount = 0;
        var roadPts = [];
        var rawClasses = new Uint8Array(Math.ceil(total / step) + 10);

        for (var p = 0; p < total; p += step) {
            var base = dataStart + p * recLen;
            if (base + recLen > buffer.byteLength) break;

            var xi = dv.getInt32(base,     true);
            var yi = dv.getInt32(base + 4, true);
            var zi = dv.getInt32(base + 8, true);

            var xw = (xi * hdr.xScale + hdr.xOffset - cx) * lonScale;
            var yw = (yi * hdr.yScale + hdr.yOffset - cy) * latScale;
            var zw = (zi * hdr.zScale + hdr.zOffset - cz);

            positions[idx * 3]     = xw;
            positions[idx * 3 + 1] = yw;
            positions[idx * 3 + 2] = zw;

            // 1. Classification Color
            var cls = dv.getUint8(base + clsOff) & 0x1F;
            rawClasses[idx] = cls;
            var cCol = classColor(cls);
            classColors[idx * 3]     = cCol.r;
            classColors[idx * 3 + 1] = cCol.g;
            classColors[idx * 3 + 2] = cCol.b;

            // Automated GIS Feature Classification Binning
            if (cls === 6) {
                bldPts.push({ x: xw, y: yw, z: zw });
            } else if (cls === 3 || cls === 4 || cls === 5) {
                vegCount++;
            } else if (cls === 2) {
                groundCount++;
            } else if (cls === 9) {
                waterCount++;
            } else if (cls === 11) {
                roadPts.push({ x: xw, y: yw, z: zw });
            }

            // 2. Aerial RGB Color (if available)
            if (hasRGB && base + rgbOff + 6 <= buffer.byteLength) {
                var rVal = dv.getUint16(base + rgbOff, true) / rgbScale;
                var gVal = dv.getUint16(base + rgbOff + 2, true) / rgbScale;
                var bVal = dv.getUint16(base + rgbOff + 4, true) / rgbScale;
                rVal = Math.min(1.0, Math.max(0.0, rVal * 1.3)); // slight contrast boost
                gVal = Math.min(1.0, Math.max(0.0, gVal * 1.3));
                bVal = Math.min(1.0, Math.max(0.0, bVal * 1.3));
                rgbColors[idx * 3]     = rVal;
                rgbColors[idx * 3 + 1] = gVal;
                rgbColors[idx * 3 + 2] = bVal;
                if (rVal > 0.05 || gVal > 0.05 || bVal > 0.05) hasValidRGB = true;
            } else {
                rgbColors[idx * 3]     = cCol.r;
                rgbColors[idx * 3 + 1] = cCol.g;
                rgbColors[idx * 3 + 2] = cCol.b;
            }

            // 3. Elevation Color
            var actualZ = zi * hdr.zScale + hdr.zOffset;
            var normZ = (actualZ - hdr.minZ) / zDelta;
            var eCol = elevationColor(normZ);
            elevColors[idx * 3]     = eCol.r;
            elevColors[idx * 3 + 1] = eCol.g;
            elevColors[idx * 3 + 2] = eCol.b;

            idx++;
        }

        // Default display color set: Aerial RGB if available, otherwise Classification
        var activeColors = (hasRGB && hasValidRGB) ? rgbColors : classColors;
        var defaultMode  = (hasRGB && hasValidRGB) ? 'rgb' : 'class';

        var geom = new THREE.Geometry();
        for (var k = 0; k < idx; k++) {
            geom.vertices.push(new THREE.Vector3(positions[k * 3], positions[k * 3 + 1], positions[k * 3 + 2]));
            geom.colors.push(new THREE.Color(activeColors[k * 3], activeColors[k * 3 + 1], activeColors[k * 3 + 2]));
        }
        geom.computeBoundingBox();

        return {
            geometry: geom,
            classifications: rawClasses.subarray(0, idx),
            colorSets: {
                rgb:   rgbColors,
                class: classColors,
                elev:  elevColors
            },
            hasRGB: hasRGB && hasValidRGB,
            activeMode: defaultMode,
            classifiedFeatures: {
                buildingPoints: bldPts,
                vegCount: vegCount,
                groundCount: groundCount,
                waterCount: waterCount,
                roadPoints: roadPts,
                totalPoints: idx
            },
            meta: {
                version:        hdr.version,
                pointFormat:    hdr.pointFormat,
                baseFormat:     baseFmt,
                totalPoints:    total,
                renderedPoints: idx,
                subsampled:     step > 1,
                step:           step,
                minX: hdr.minX, maxX: hdr.maxX,
                minY: hdr.minY, maxY: hdr.maxY,
                minZ: hdr.minZ, maxZ: hdr.maxZ,
                isDegrees:      isDegrees,
                dimX: (hdr.maxX - hdr.minX) * lonScale,
                dimY: (hdr.maxY - hdr.minY) * latScale,
                dimZ: hdr.maxZ - hdr.minZ,
                centreX: cx, centreY: cy, centreZ: cz,
                srs: srs
            }
        };
    };

    // -------------------------------------------------------------------------
    // Load parsed LAS geometry into the Acute3D scene
    // -------------------------------------------------------------------------
    Acute3DApp.loadPointCloud = function (buffer, name, filePath) {
        if (Acute3DApp.showLoadingToast) {
            Acute3DApp.showLoadingToast('Parsing point cloud ' + name + '...');
        }

        // Check if file is LASzip compressed (point format >= 128)
        var dvCheck = new DataView(buffer);
        if (dvCheck.byteLength >= 105) {
            var fmt = dvCheck.getUint8(104);
            if (fmt >= 128) {
                // LAZ detected: route to backend decompressor
                if (Acute3DApp.showLoadingToast) {
                    Acute3DApp.showLoadingToast('Decompressing LAZ file via backend...');
                }
                fetch('/api/decompress_laz', {
                    method: 'POST',
                    body: buffer
                }).then(function (res) {
                    if (!res.ok) {
                        return res.text().then(function (errBody) {
                            var msg = 'LAZ decompression failed';
                            try {
                                var j = JSON.parse(errBody);
                                msg = j.error || j.message || msg;
                            } catch (e) {
                                msg = errBody || msg;
                            }
                            throw new Error(msg);
                        });
                    }
                    return res.arrayBuffer();
                }).then(function (decompressedBuf) {
                    Acute3DApp.loadPointCloud(decompressedBuf, name);
                }).catch(function (err) {
                    console.error('[LAZ Decompression Error]', err);
                    if (Acute3DApp.showLoadingToast) {
                        Acute3DApp.showLoadingToast('Decompression error: ' + err.message, true);
                    }
                });
                return;
            }
        }

        var result;
        try {
            result = Acute3DApp.parseLAS(buffer, name);
        } catch (e) {
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('LAS parse error: ' + e.message, true);
            }
            console.error('[LAS]', e);
            return;
        }

        var geom = result.geometry;
        var meta = result.meta;

        var MatConstructor = THREE.PointCloudMaterial || THREE.PointsMaterial || THREE.ParticleBasicMaterial;
        var PointCloudConstructor = THREE.PointCloud || THREE.Points || THREE.ParticleSystem;

        var mat = new MatConstructor({
            size: 4.0,
            vertexColors: THREE.VertexColors,
            sizeAttenuation: false,
            transparent: false
        });

        var cloud = new PointCloudConstructor(geom, mat);
        cloud.name = 'LASPointCloud_' + name;

        var c3d = Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null;
        if (c3d && c3d.__kD) {
            Acute3DApp.clearCurrentModels(c3d);
            c3d.__kD.add(cloud);
            c3d.__kD.updateMatrixWorld(true);

            // Compute bounds and dimensions
            geom.computeBoundingBox();
            var center = geom.boundingBox.center ? geom.boundingBox.center() : new THREE.Vector3(0, 0, 0);
            var size = geom.boundingBox.size ? geom.boundingBox.size() : new THREE.Vector3(100, 100, 50);
            var maxHorizontal = Math.max(size.x, size.y) || 100;
            
            // Optimal camera distance: Model fills 80% of the viewport naturally without tiny float
            var fovRad = (c3d.__kz && c3d.__kz.fov ? c3d.__kz.fov : 45) * Math.PI / 180;
            var fitDist = (maxHorizontal * 0.5) / Math.tan(fovRad * 0.5);
            var camDist = Math.max(15, fitDist * 0.88);

            // Natural 38-degree oblique elevation looking from south towards north
            var angleElevation = 38 * Math.PI / 180;
            var dy = -camDist * Math.cos(angleElevation);
            var dz = camDist * Math.sin(angleElevation);

            if (c3d.__kz) {
                c3d.__kz.up.set(0, 0, 1);
                c3d.__kz.position.set(center.x, center.y + dy, center.z + dz);
                c3d.__kz.near = Math.max(0.1, maxHorizontal * 0.002);
                c3d.__kz.far  = Math.max(100000, maxHorizontal * 50);
                c3d.__kz.lookAt(center);
                c3d.__kz.updateProjectionMatrix();
            }

            if (c3d.__kH) {
                c3d.__kH.target.copy(center);
                if (typeof c3d.__kH.setResetValues === 'function' && c3d.__kz) {
                    c3d.__kH.setResetValues(center, c3d.__kz.position, c3d.__kz.up);
                }
                c3d.__kH.update();
            }
            if (c3d.__kJ) c3d.__kJ.copy(center);
            if (c3d.__kL && c3d.__kz) c3d.__kL.copy(c3d.__kz.position);
            if (c3d.__kN) c3d.__kN.set(0, 0, 1);

            // Set dark slate background on canvas renderer for high contrast
            if (c3d.__kG && typeof c3d.__kG.setClearColor === 'function') {
                c3d.__kG.setClearColor(0x0f172a, 1.0);
            }

            if (typeof c3d.updateCanvas === 'function') {
                c3d.updateCanvas();
            }
        }

        // Store state references
        var resolvedPath = filePath || Acute3DApp.state.currentScenePath || ('Scene/' + name + '.las');
        Acute3DApp.state.currentScenePath = resolvedPath;
        Acute3DApp.state.currentPointCloud = {
            mesh: cloud,
            geometry: geom,
            colorSets: result.colorSets,
            classifications: result.classifications,
            material: mat,
            meta: meta,
            name: name,
            filePath: resolvedPath,
            activeMode: result.activeMode
        };
        Acute3DApp.state.custom3DMesh = cloud;
        Acute3DApp.state.currentSceneName = name;

        if (Acute3DApp.updateDatasetBadge) Acute3DApp.updateDatasetBadge(name);
        if (Acute3DApp.addRecentScene)     Acute3DApp.addRecentScene(name, name + ' (LAS)', 'LAS Point Cloud');

        // Show info panel & interactive controls
        Acute3DApp.showLASInfoPanel(result, name);

        // Run automated urban feature extraction for this point cloud dataset
        if (Acute3DApp.CityAnalysis && typeof Acute3DApp.CityAnalysis.onDatasetLoaded === 'function') {
            Acute3DApp.CityAnalysis.onDatasetLoaded('las', name, result);
        }

        // Notify Tree Analyzer of newly loaded point cloud dataset
        if (Acute3DApp.TreeAnalyzer && typeof Acute3DApp.TreeAnalyzer.onPointCloudLoaded === 'function') {
            try {
                Acute3DApp.TreeAnalyzer.onPointCloudLoaded(name, meta, resolvedPath);
            } catch (err) {
                console.warn('[Tree Analyzer Hook Notice]:', err);
            }
        }

        var loadedMsg = meta.subsampled
            ? 'Point Cloud loaded: ' + meta.renderedPoints.toLocaleString() + ' / ' + meta.totalPoints.toLocaleString() + ' pts (1:' + meta.step + ')'
            : 'Point Cloud loaded: ' + meta.renderedPoints.toLocaleString() + ' points';

        if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast(loadedMsg);
        if (Acute3DApp.closeModal)       Acute3DApp.closeModal();
    };

    // -------------------------------------------------------------------------
    // Professional 3D Viewport & Camera Controller Presets
    // -------------------------------------------------------------------------
    Acute3DApp.fitCameraToModel = function (preset) {
        var c3d = Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null;
        if (!c3d || !c3d.__kz) return;
        var pcloud = Acute3DApp.state.currentPointCloud;
        var geom = null;
        if (Acute3DApp.TreeAnalyzer && Acute3DApp.TreeAnalyzer.currentViewMode === 'trees_only' && Acute3DApp.TreeAnalyzer.layers && Acute3DApp.TreeAnalyzer.layers.treeOnlyCloud) {
            geom = Acute3DApp.TreeAnalyzer.layers.treeOnlyCloud.geometry;
        } else if (pcloud) {
            geom = pcloud.geometry;
        } else if (Acute3DApp.state.custom3DMesh) {
            geom = Acute3DApp.state.custom3DMesh.geometry;
        }
        if (!geom) return;

        geom.computeBoundingBox();
        var center = geom.boundingBox.center ? geom.boundingBox.center() : new THREE.Vector3(0, 0, 0);
        var size = geom.boundingBox.size ? geom.boundingBox.size() : new THREE.Vector3(100, 100, 50);
        var maxHorizontal = Math.max(size.x, size.y) || 100;
        var fovRad = (c3d.__kz.fov || 45) * Math.PI / 180;
        var fitDist = (maxHorizontal * 0.5) / Math.tan(fovRad * 0.5);
        var camDist = Math.max(15, fitDist * 0.88);

        preset = preset || 'fit';

        if (preset === 'top') {
            // Top View (2D Nadir)
            c3d.__kz.up.set(0, 1, 0);
            c3d.__kz.position.set(center.x, center.y, center.z + camDist);
        } else if (preset === 'front') {
            // Front View (South looking North)
            c3d.__kz.up.set(0, 0, 1);
            c3d.__kz.position.set(center.x, center.y - camDist, center.z);
        } else if (preset === 'side') {
            // Side View (West looking East)
            c3d.__kz.up.set(0, 0, 1);
            c3d.__kz.position.set(center.x - camDist, center.y, center.z);
        } else {
            // Default 3D Isometric Oblique
            var angleElevation = 38 * Math.PI / 180;
            var dy = -camDist * Math.cos(angleElevation);
            var dz = camDist * Math.sin(angleElevation);
            c3d.__kz.up.set(0, 0, 1);
            c3d.__kz.position.set(center.x, center.y + dy, center.z + dz);
        }

        c3d.__kz.lookAt(center);
        c3d.__kz.updateProjectionMatrix();

        if (c3d.__kH) {
            c3d.__kH.target.copy(center);
            c3d.__kH.update();
        }
        if (c3d.__kJ) c3d.__kJ.copy(center);
        if (typeof c3d.updateCanvas === 'function') c3d.updateCanvas();
    };

    Acute3DApp.setBackgroundColor = function (colorHex) {
        var c3d = Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null;
        if (c3d && c3d.__kG && typeof c3d.__kG.setClearColor === 'function') {
            c3d.__kG.setClearColor(colorHex, 1.0);
            if (typeof c3d.updateCanvas === 'function') c3d.updateCanvas();
        }
    };

    // -------------------------------------------------------------------------
    // Sliced Reader for Gigantic Local LAS Files (> 200MB / > 2GB)
    // -------------------------------------------------------------------------
    Acute3DApp.loadLargePointCloud = function (file, name) {
        if (Acute3DApp.showLoadingToast) {
            Acute3DApp.showLoadingToast('Reading header of ' + file.name + '...');
        }

        // Read first 1024 bytes
        var hdrSlice = file.slice(0, 1024);
        var rHdr = new FileReader();
        rHdr.onload = function (e) {
            try {
                var dv = new DataView(e.target.result);
                var hdr = parseLASHeader(dv);

                if (hdr.pointFormat >= 128) {
                    if (Acute3DApp.uploadAndDecompressPointCloud) {
                        Acute3DApp.uploadAndDecompressPointCloud(file, name);
                    } else if (Acute3DApp.showLoadingToast) {
                        Acute3DApp.showLoadingToast('Streaming large LAZ point cloud to decompression engine...', false);
                    }
                    return;
                }

                var total = hdr.numPoints;
                var recLen = hdr.pointRecLen;
                var offset = hdr.offsetToPoints;

                // Sample target 1,200,000 points across the entire file
                var TARGET = 1200000;
                var step = Math.max(1, Math.ceil(total / TARGET));
                var numSlices = 24;
                var ptsPerSlice = Math.floor(TARGET / numSlices);
                var sliceStride = Math.floor(total / numSlices);

                var cx = (hdr.minX + hdr.maxX) * 0.5;
                var cy = (hdr.minY + hdr.maxY) * 0.5;
                var cz = (hdr.minZ + hdr.maxZ) * 0.5;

                var isDegrees = (Math.abs(hdr.minX) <= 180 && Math.abs(hdr.maxX) <= 180 &&
                                 Math.abs(hdr.minY) <= 90  && Math.abs(hdr.maxY) <= 90 &&
                                 (hdr.maxX - hdr.minX) < 1.0 && (hdr.maxY - hdr.minY) < 1.0);
                var latScale = isDegrees ? 111320.0 : 1.0;
                var lonScale = isDegrees ? 111320.0 * Math.cos(cy * Math.PI / 180.0) : 1.0;

                var geom = new THREE.Geometry();
                var sliceIdx = 0;

                function readNextSlice() {
                    if (sliceIdx >= numSlices) {
                        // Finished reading all slices!
                        geom.computeBoundingBox();
                        var mat = new THREE.PointCloudMaterial({
                            size: 4.0,
                            vertexColors: THREE.VertexColors,
                            sizeAttenuation: false
                        });
                        var cloud = new THREE.PointCloud(geom, mat);
                        cloud.name = 'LASPointCloud_' + name;

                        var c3d = Acute3DApp.getCanvas3D();
                        if (c3d && c3d.__kD) {
                            Acute3DApp.clearCurrentModels(c3d);
                            c3d.__kD.add(cloud);
                            c3d.__kD.updateMatrixWorld(true);

                            var center = geom.boundingBox.center();
                            var size = geom.boundingBox.size();
                            var maxDim = Math.max(size.x, Math.max(size.y, size.z)) || 100;
                            var camDist = maxDim * 1.5;

                            if (c3d.__kz) {
                                c3d.__kz.up.set(0, 0, 1);
                                c3d.__kz.position.set(center.x + camDist * 0.4, center.y - camDist * 1.1, center.z + camDist * 0.85);
                                c3d.__kz.near = Math.max(0.1, maxDim * 0.001);
                                c3d.__kz.far = Math.max(50000, maxDim * 50);
                                c3d.__kz.lookAt(center);
                                c3d.__kz.updateProjectionMatrix();
                            }
                            if (c3d.__kH) {
                                c3d.__kH.target.copy(center);
                                c3d.__kH.update();
                            }
                            c3d.updateCanvas();
                        }

                        if (Acute3DApp.hideLoadingToast) {
                            Acute3DApp.hideLoadingToast('Loaded ' + geom.vertices.length.toLocaleString() + ' sampled points from ' + name);
                        }
                        return;
                    }

                    var pStart = sliceIdx * sliceStride;
                    var bStart = offset + pStart * recLen;
                    var bEnd   = Math.min(file.size, bStart + ptsPerSlice * step * recLen);
                    var sl = file.slice(bStart, bEnd);

                    var r = new FileReader();
                    r.onload = function (ev) {
                        var chunkDv = new DataView(ev.target.result);
                        var bytesInChunk = ev.target.result.byteLength;
                        var ptsInChunk = Math.floor(bytesInChunk / recLen);

                        for (var i = 0; i < ptsInChunk; i += step) {
                            var b = i * recLen;
                            var xi = chunkDv.getInt32(b, true);
                            var yi = chunkDv.getInt32(b + 4, true);
                            var zi = chunkDv.getInt32(b + 8, true);

                            var xw = (xi * hdr.xScale + hdr.xOffset - cx) * lonScale;
                            var yw = (yi * hdr.yScale + hdr.yOffset - cy) * latScale;
                            var zw = (zi * hdr.zScale + hdr.zOffset - cz);

                            var cls = chunkDv.getUint8(b + 15) & 0x1F;
                            var col = classColor(cls);

                            // Check RGB if present
                            if (recLen >= 34) {
                                var r16 = chunkDv.getUint16(b + 28, true);
                                var g16 = chunkDv.getUint16(b + 30, true);
                                var b16 = chunkDv.getUint16(b + 32, true);
                                if (r16 > 0 || g16 > 0 || b16 > 0) {
                                    col = {
                                        r: Math.min(1.0, (r16 / 65535.0) * 1.3),
                                        g: Math.min(1.0, (g16 / 65535.0) * 1.3),
                                        b: Math.min(1.0, (b16 / 65535.0) * 1.3)
                                    };
                                }
                            }

                            geom.vertices.push(new THREE.Vector3(xw, yw, zw));
                            geom.colors.push(new THREE.Color(col.r, col.g, col.b));
                        }

                        sliceIdx++;
                        if (Acute3DApp.showLoadingToast) {
                            Acute3DApp.showLoadingToast('Reading 3D slices: ' + Math.round((sliceIdx / numSlices) * 100) + '%...');
                        }
                        readNextSlice();
                    };
                    r.readAsArrayBuffer(sl);
                }

                readNextSlice();
            } catch (err) {
                console.error('Large file slice error:', err);
                if (Acute3DApp.showLoadingToast) {
                    Acute3DApp.showLoadingToast('Error slicing large LAS: ' + err.message, true);
                }
            }
        };
        rHdr.readAsArrayBuffer(hdrSlice);
    };

    // -------------------------------------------------------------------------
    // Interactive Color Switcher
    // -------------------------------------------------------------------------
    Acute3DApp.switchPointCloudColorMode = function (mode) {
        var pc = Acute3DApp.state.currentPointCloud;
        if (!pc || !pc.geometry || !pc.colorSets) return;

        var colorsArr = pc.colorSets[mode];
        if (!colorsArr) return;

        var geom = pc.geometry;
        var len = geom.colors.length;
        for (var i = 0; i < len; i++) {
            geom.colors[i].setRGB(colorsArr[i * 3], colorsArr[i * 3 + 1], colorsArr[i * 3 + 2]);
        }
        geom.colorsNeedUpdate = true;

        var c3d = Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null;
        if (c3d && typeof c3d.updateCanvas === 'function') {
            c3d.updateCanvas();
        }

        pc.activeMode = mode;

        document.querySelectorAll('.ac-las-mode-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
        });

        var leg = document.getElementById('ac-las-legend-wrap');
        if (leg) {
            leg.style.display = (mode === 'class') ? 'block' : 'none';
        }
    };

    // -------------------------------------------------------------------------
    // Point Size Adjuster
    // -------------------------------------------------------------------------
    Acute3DApp.adjustPointSize = function (delta) {
        var pc = Acute3DApp.state.currentPointCloud;
        if (!pc || !pc.material) return;

        var newSize = Math.max(1.0, Math.min(12.0, (pc.material.size || 4.0) + delta));
        pc.material.size = newSize;

        var valEl = document.getElementById('ac-las-pt-size');
        if (valEl) valEl.textContent = newSize.toFixed(1) + 'px';

        var c3d = Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null;
        if (c3d && typeof c3d.updateCanvas === 'function') {
            c3d.updateCanvas();
        }
    };

    // -------------------------------------------------------------------------
    // LAS Info Panel with Interactive Mode & Size Controls
    // -------------------------------------------------------------------------
    Acute3DApp.showLASInfoPanel = function (result, name) {
        var existing = document.getElementById('ac-las-info-panel');
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

        var meta = result.meta;
        var xRange = (meta.dimX || (meta.maxX - meta.minX)).toFixed(1);
        var yRange = (meta.dimY || (meta.maxY - meta.minY)).toFixed(1);
        var zRange = (meta.dimZ || (meta.maxZ - meta.minZ)).toFixed(1);
        var areaM2 = (meta.dimX || (meta.maxX - meta.minX)) * (meta.dimY || (meta.maxY - meta.minY));
        var density = areaM2 > 0 ? (meta.totalPoints / areaM2).toFixed(1) : '–';
        var activeMode = result.activeMode || 'class';

        var panel = document.createElement('div');
        panel.id = 'ac-las-info-panel';
        panel.className = 'ac-las-info-card';
        panel.innerHTML = `
            <div class="ac-las-card-header">
                <div class="ac-las-card-title">
                    <span class="ac-las-status-dot"></span>
                    <strong>${name}</strong>
                    <span class="ac-badge-fmt">LAS ${meta.version}</span>
                </div>
                <button class="ac-las-close-btn" id="ac-las-panel-close" title="Dismiss">&#x2715;</button>
            </div>

            <!-- Interactive Display Mode Switcher -->
            <div class="ac-las-mode-bar" style="display:flex;gap:4px;margin-bottom:10px;">
                <button class="ac-las-mode-btn ${activeMode === 'class' ? 'active' : ''}" data-mode="class" title="ASPRS Classification (Ground, Trees, Buildings)">Classification</button>
                ${result.hasRGB ? `<button class="ac-las-mode-btn ${activeMode === 'rgb' ? 'active' : ''}" data-mode="rgb" title="Aerial Orthophoto RGB">Aerial RGB</button>` : ''}
                <button class="ac-las-mode-btn ${activeMode === 'elev' ? 'active' : ''}" data-mode="elev" title="Hypsometric Elevation Tint">Elevation</button>
            </div>

            <!-- Point Size Adjuster -->
            <div class="ac-las-size-row" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding:4px 8px;background:rgba(255,255,255,0.05);border-radius:6px;font-size:11px;">
                <span style="color:#94a3b8;">Point Size</span>
                <div style="display:flex;align-items:center;gap:6px;">
                    <button class="ac-las-size-btn" id="ac-las-size-minus" style="width:22px;height:22px;border:none;background:rgba(255,255,255,0.1);color:#fff;border-radius:4px;cursor:pointer;">–</button>
                    <span id="ac-las-pt-size" style="font-weight:600;min-width:36px;text-align:center;">4.0px</span>
                    <button class="ac-las-size-btn" id="ac-las-size-plus" style="width:22px;height:22px;border:none;background:rgba(255,255,255,0.1);color:#fff;border-radius:4px;cursor:pointer;">+</button>
                </div>
            </div>

            <div class="ac-las-grid">
                <div class="ac-las-stat">
                    <span class="ac-las-stat-label">Total Points</span>
                    <span class="ac-las-stat-val">${meta.totalPoints.toLocaleString()}</span>
                </div>
                <div class="ac-las-stat">
                    <span class="ac-las-stat-label">Rendered</span>
                    <span class="ac-las-stat-val">${meta.renderedPoints.toLocaleString()}${meta.subsampled ? ' (1:' + meta.step + ')' : ''}</span>
                </div>
                <div class="ac-las-stat">
                    <span class="ac-las-stat-label">Density</span>
                    <span class="ac-las-stat-val">${density} pts/m²</span>
                </div>
                <div class="ac-las-stat">
                    <span class="ac-las-stat-label">Format</span>
                    <span class="ac-las-stat-val">Format ${meta.baseFormat !== undefined ? meta.baseFormat : meta.pointFormat}</span>
                </div>
                <div class="ac-las-stat" style="grid-column: span 2;">
                    <span class="ac-las-stat-label">Elevation (Z)</span>
                    <span class="ac-las-stat-val">${meta.minZ.toFixed(2)} m → ${meta.maxZ.toFixed(2)} m (Δ ${zRange} m)</span>
                </div>
                <div class="ac-las-stat" style="grid-column: span 2;">
                    <span class="ac-las-stat-label">Dimensions</span>
                    <span class="ac-las-stat-val">${xRange} m × ${yRange} m</span>
                </div>
            </div>

            <div id="ac-las-legend-wrap" style="display:${activeMode === 'class' ? 'block' : 'none'};">
                <div class="ac-las-legend-title">Classification Legend</div>
                <div class="ac-las-legend-items">
                    ${buildLegendHTML()}
                </div>
            </div>
        `;

        document.body.appendChild(panel);

        var closeBtn = document.getElementById('ac-las-panel-close');
        if (closeBtn) {
            closeBtn.onclick = function () {
                if (panel.parentNode) panel.parentNode.removeChild(panel);
            };
        }

        panel.querySelectorAll('.ac-las-mode-btn').forEach(function (btn) {
            btn.onclick = function () {
                var m = btn.getAttribute('data-mode');
                Acute3DApp.switchPointCloudColorMode(m);
            };
        });

        var minusBtn = document.getElementById('ac-las-size-minus');
        if (minusBtn) minusBtn.onclick = function () { Acute3DApp.adjustPointSize(-0.5); };
        var plusBtn  = document.getElementById('ac-las-size-plus');
        if (plusBtn)  plusBtn.onclick  = function () { Acute3DApp.adjustPointSize(+0.5); };
    };

    function buildLegendHTML() {
        var shown = [2, 3, 4, 5, 6, 9];
        return shown.map(function (k) {
            var c = CLASSIFICATION_COLORS[k];
            return '<div class="ac-las-legend-item">' +
                '<span class="ac-las-dot" style="background:' + c.hex + '"></span>' +
                '<span class="ac-las-legend-label">' + c.label + '</span>' +
            '</div>';
        }).join('');
    }

})(window);

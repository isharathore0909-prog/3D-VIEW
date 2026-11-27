/**
 * AI-POWERED 3D TREE ANALYSIS & MEASUREMENT MODULE
 * Frontend Engine & 3D Viewer Integration
 * Focuses strictly on:
 *   1. TOTAL TREE COUNT
 *   2. INDIVIDUAL TREE HEIGHT (METRES)
 *   3. INDIVIDUAL TREE CANOPY DIAMETER (METRES)
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};

    // -------------------------------------------------------------
    // Three.js Geometry Polyfills for Acute3D Viewer Build
    // -------------------------------------------------------------
    if (global.THREE) {
        if (!THREE.SphereGeometry) {
            THREE.SphereGeometry = function (radius, widthSegments, heightSegments) {
                THREE.Geometry.call(this);
                radius = radius || 1;
                widthSegments = Math.max(3, Math.floor(widthSegments) || 8);
                heightSegments = Math.max(2, Math.floor(heightSegments) || 6);

                var phiStart = 0, phiLength = Math.PI * 2;
                var thetaStart = 0, thetaLength = Math.PI;
                var grid = [];

                for (var iy = 0; iy <= heightSegments; iy++) {
                    var verticesRow = [];
                    var v = iy / heightSegments;
                    for (var ix = 0; ix <= widthSegments; ix++) {
                        var u = ix / widthSegments;
                        var x = -radius * Math.cos(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength);
                        var y = radius * Math.cos(thetaStart + v * thetaLength);
                        var z = radius * Math.sin(phiStart + u * phiLength) * Math.sin(thetaStart + v * thetaLength);
                        this.vertices.push(new THREE.Vector3(x, y, z));
                        verticesRow.push(this.vertices.length - 1);
                    }
                    grid.push(verticesRow);
                }

                for (var iy = 0; iy < heightSegments; iy++) {
                    for (var ix = 0; ix < widthSegments; ix++) {
                        var a = grid[iy][ix + 1];
                        var b = grid[iy][ix];
                        var c = grid[iy + 1][ix];
                        var d = grid[iy + 1][ix + 1];
                        if (iy !== 0) this.faces.push(new THREE.Face3(a, b, d));
                        if (iy !== heightSegments - 1) this.faces.push(new THREE.Face3(b, c, d));
                    }
                }
                this.computeFaceNormals();
                this.computeVertexNormals();
            };
            THREE.SphereGeometry.prototype = Object.create(THREE.Geometry.prototype);
        }

        if (!THREE.CylinderGeometry) {
            THREE.CylinderGeometry = function (radiusTop, radiusBottom, height, radialSegments) {
                THREE.Geometry.call(this);
                radiusTop = radiusTop !== undefined ? radiusTop : 1;
                radiusBottom = radiusBottom !== undefined ? radiusBottom : 1;
                height = height !== undefined ? height : 1;
                radialSegments = Math.max(3, Math.floor(radialSegments) || 8);

                var halfHeight = height / 2;
                for (var i = 0; i <= radialSegments; i++) {
                    var theta = (i / radialSegments) * Math.PI * 2;
                    var sinT = Math.sin(theta);
                    var cosT = Math.cos(theta);
                    this.vertices.push(new THREE.Vector3(radiusTop * cosT, halfHeight, radiusTop * sinT));
                    this.vertices.push(new THREE.Vector3(radiusBottom * cosT, -halfHeight, radiusBottom * sinT));
                }
                for (var i = 0; i < radialSegments; i++) {
                    var v1 = i * 2;
                    var v2 = i * 2 + 1;
                    var v3 = (i + 1) * 2;
                    var v4 = (i + 1) * 2 + 1;
                    this.faces.push(new THREE.Face3(v1, v2, v3));
                    this.faces.push(new THREE.Face3(v2, v4, v3));
                }
                this.computeFaceNormals();
            };
            THREE.CylinderGeometry.prototype = Object.create(THREE.Geometry.prototype);
        }

        if (!THREE.CircleGeometry) {
            THREE.CircleGeometry = function (radius, segments) {
                THREE.Geometry.call(this);
                radius = radius || 1;
                segments = Math.max(3, segments || 16);
                this.vertices.push(new THREE.Vector3(0, 0, 0));
                for (var i = 0; i <= segments; i++) {
                    var theta = (i / segments) * Math.PI * 2;
                    this.vertices.push(new THREE.Vector3(radius * Math.cos(theta), radius * Math.sin(theta), 0));
                }
                for (var i = 1; i <= segments; i++) {
                    this.faces.push(new THREE.Face3(0, i, i + 1));
                }
                this.computeFaceNormals();
            };
            THREE.CircleGeometry.prototype = Object.create(THREE.Geometry.prototype);
        }

        if (!THREE.RingGeometry) {
            THREE.RingGeometry = function (innerRadius, outerRadius, thetaSegments) {
                THREE.Geometry.call(this);
                innerRadius = innerRadius || 0.5;
                outerRadius = outerRadius || 1;
                thetaSegments = Math.max(3, thetaSegments || 16);
                for (var i = 0; i <= thetaSegments; i++) {
                    var theta = (i / thetaSegments) * Math.PI * 2;
                    var cosT = Math.cos(theta), sinT = Math.sin(theta);
                    this.vertices.push(new THREE.Vector3(innerRadius * cosT, innerRadius * sinT, 0));
                    this.vertices.push(new THREE.Vector3(outerRadius * cosT, outerRadius * sinT, 0));
                }
                for (var i = 0; i < thetaSegments; i++) {
                    var v1 = i * 2;
                    var v2 = i * 2 + 1;
                    var v3 = (i + 1) * 2;
                    var v4 = (i + 1) * 2 + 1;
                    this.faces.push(new THREE.Face3(v1, v2, v3));
                    this.faces.push(new THREE.Face3(v2, v4, v3));
                }
                this.computeFaceNormals();
            };
            THREE.RingGeometry.prototype = Object.create(THREE.Geometry.prototype);
        }

        if (!THREE.LineBasicMaterial) {
            THREE.LineBasicMaterial = function (params) {
                params = params || {};
                this.color = params.color !== undefined ? (params.color instanceof THREE.Color ? params.color : new THREE.Color(params.color)) : new THREE.Color(0xffffff);
                this.linewidth = params.linewidth || 1;
                this.transparent = !!params.transparent;
                this.opacity = params.opacity !== undefined ? params.opacity : 1.0;
            };
        }

        if (!THREE.Line) {
            THREE.Line = function (geometry, material) {
                THREE.Object3D.call(this);
                this.geometry = geometry;
                this.material = material;
                this.type = 'Line';
            };
            THREE.Line.prototype = Object.create(THREE.Object3D.prototype);
        }
    }

    // -------------------------------------------------------------
    // Geometry Ribbon & Stem Helpers for Robust WebGL Rendering
    // -------------------------------------------------------------
    function createPolyRibbonGeometry(pts, width) {
        var geom = new THREE.Geometry();
        if (!pts || pts.length < 2) return geom;
        width = width || 0.4;
        var halfW = width / 2.0;

        for (var i = 0; i < pts.length - 1; i++) {
            var p1 = pts[i];
            var p2 = pts[i + 1];
            var dx = p2[0] - p1[0];
            var dy = p2[1] - p1[1];
            var len = Math.sqrt(dx * dx + dy * dy);
            if (len < 0.001) continue;
            var nx = -dy / len * halfW;
            var ny = dx / len * halfW;
            var z = p1[2] || 0;

            var baseIdx = geom.vertices.length;
            geom.vertices.push(new THREE.Vector3(p1[0] - nx, p1[1] - ny, z));
            geom.vertices.push(new THREE.Vector3(p1[0] + nx, p1[1] + ny, z));
            geom.vertices.push(new THREE.Vector3(p2[0] - nx, p2[1] - ny, z));
            geom.vertices.push(new THREE.Vector3(p2[0] + nx, p2[1] + ny, z));

            geom.faces.push(new THREE.Face3(baseIdx, baseIdx + 1, baseIdx + 2));
            geom.faces.push(new THREE.Face3(baseIdx + 1, baseIdx + 3, baseIdx + 2));
        }
        geom.computeFaceNormals();
        return geom;
    }

    function createVolumetricCanopyMesh(tx, ty, baseZ, topZ, maxW, minW, canopyMat) {
        var h = Math.max(1.0, topZ - baseZ);
        var rx = Math.max(0.4, maxW / 2.0);
        var ry = Math.max(0.4, minW / 2.0);
        var rz = h / 2.0;
        var geom = new THREE.SphereGeometry(1.0, 10, 8);
        var mesh = new THREE.Mesh(geom, canopyMat);
        mesh.scale.set(rx, ry, rz);
        mesh.position.set(tx, ty, baseZ + rz);
        return mesh;
    }

    function createTaperedStemMesh(tx, ty, gz, baseZ, rBottom, rTop, stemMat) {
        var h = Math.max(0.5, baseZ - gz);
        rBottom = rBottom || 0.22;
        rTop = rTop || 0.14;
        var geom = new THREE.CylinderGeometry(rTop, rBottom, h, 8);
        var mesh = new THREE.Mesh(geom, stemMat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(tx, ty, gz + h / 2.0);
        return mesh;
    }

    var _circleTexCache = null;
    function getCirclePointTexture() {
        if (_circleTexCache) return _circleTexCache;
        var cvs = document.createElement('canvas');
        cvs.width = 32;
        cvs.height = 32;
        var ctx = cvs.getContext('2d');
        var grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        grad.addColorStop(0, 'rgba(255,255,255,1.0)');
        grad.addColorStop(0.65, 'rgba(255,255,255,0.9)');
        grad.addColorStop(1, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(16, 16, 16, 0, Math.PI * 2);
        ctx.fill();
        _circleTexCache = new THREE.Texture(cvs);
        _circleTexCache.needsUpdate = true;
        return _circleTexCache;
    }

    function createCrownBoundaryRing(polygon, crownZ, colHex, width) {
        if (!polygon || polygon.length < 3) return null;
        var pts = [];
        for (var i = 0; i < polygon.length; i++) {
            pts.push([polygon[i][0], polygon[i][1], crownZ]);
        }
        pts.push([polygon[0][0], polygon[0][1], crownZ]);
        var geom = createPolyRibbonGeometry(pts, width || 0.28);
        var mat = new THREE.MeshBasicMaterial({
            color: colHex || 0x10b981,
            side: THREE.DoubleSide,
            depthTest: false
        });
        var mesh = new THREE.Mesh(geom, mat);
        mesh.renderOrder = 998;
        return mesh;
    }

    function createBoundingBox3DMesh(bx0, by0, bx1, by1, gz, topZ, colHex) {
        var group = new THREE.Object3D();
        colHex = colHex || 0xf59e0b; // Vibrant Amber / Yellow-Orange matching reference image

        // 1. Top Crown Outline Rectangle Ribbon (visible from Nadir 2D orthomosaic)
        var topPts = [
            [bx0, by0, topZ + 0.35],
            [bx1, by0, topZ + 0.35],
            [bx1, by1, topZ + 0.35],
            [bx0, by1, topZ + 0.35],
            [bx0, by0, topZ + 0.35]
        ];
        var topRibbon = new THREE.Mesh(
            createPolyRibbonGeometry(topPts, 0.38),
            new THREE.MeshBasicMaterial({ color: colHex, side: THREE.DoubleSide, depthTest: false })
        );
        topRibbon.renderOrder = 999;
        group.add(topRibbon);

        // 2. Base Ground Rectangle Ribbon
        var botPts = [
            [bx0, by0, gz + 0.10],
            [bx1, by0, gz + 0.10],
            [bx1, by1, gz + 0.10],
            [bx0, by1, gz + 0.10],
            [bx0, by0, gz + 0.10]
        ];
        var botRibbon = new THREE.Mesh(
            createPolyRibbonGeometry(botPts, 0.22),
            new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        group.add(botRibbon);

        // 3. Four Vertical Corner Pillars from ground to tree top
        var corners = [
            [bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]
        ];
        var cornerGeom = new THREE.Geometry();
        for (var c = 0; c < 4; c++) {
            cornerGeom.vertices.push(new THREE.Vector3(corners[c][0], corners[c][1], gz));
            cornerGeom.vertices.push(new THREE.Vector3(corners[c][0], corners[c][1], topZ));
        }
        var cornerLines = new THREE.Line(
            cornerGeom,
            new THREE.LineBasicMaterial({ color: colHex, linewidth: 2 }),
            THREE.LinePieces
        );
        group.add(cornerLines);

        return group;
    }

    function createTreeLabelSprite(treeId, heightM) {
        var canvas = document.createElement('canvas');
        canvas.width = 180;
        canvas.height = 60;
        var ctx = canvas.getContext('2d');

        // Rounded badge background (dark slate with amber border)
        var r = 8, w = 180, h = 60;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(w - r, 0);
        ctx.quadraticCurveTo(w, 0, w, r);
        ctx.lineTo(w, h - r);
        ctx.quadraticCurveTo(w, h, w - r, h);
        ctx.lineTo(r, h);
        ctx.quadraticCurveTo(0, h, 0, h - r);
        ctx.lineTo(0, r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.closePath();
        ctx.fill();

        // Amber border (matching reference image)
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Tree ID Text
        ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.fillText(treeId, w / 2, 26);

        // Tree Height
        ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillStyle = '#34d399';
        ctx.fillText(heightM.toFixed(1) + 'm', w / 2, 50);

        var texture = new THREE.Texture(canvas);
        texture.needsUpdate = true;
        var mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
        var sprite = new THREE.Sprite(mat);
        sprite.renderOrder = 1000;
        sprite.scale.set(4.6, 1.5, 1.0);
        return sprite;
    }

    function extractTreeOnlyPointCloud(rawPointCloud, ox, oy, oz) {
        if (!rawPointCloud || !rawPointCloud.geometry) return null;
        var srcGeom = rawPointCloud.geometry;
        var vCount = srcGeom.vertices.length;
        var rawClasses = rawPointCloud.classifications;
        var srcColors = srcGeom.colors;

        ox = ox || 0;
        oy = oy || 0;
        oz = oz || 0;

        var trees = (TA && TA.trees) ? TA.trees : [];
        var hasTreeBounds = trees.length > 0;

        // Build spatial hash grid of tree crown bounding circles for O(1) query
        var crownGrid = {};
        if (hasTreeBounds) {
            for (var ti = 0; ti < trees.length; ti++) {
                var tr = trees[ti];
                var rad = Math.max(1.5, (tr.canopy_diameter_m || 4.0) * 0.55);
                var minGx = Math.floor((tr.x - rad) / 10.0);
                var maxGx = Math.floor((tr.x + rad) / 10.0);
                var minGy = Math.floor((tr.y - rad) / 10.0);
                var maxGy = Math.floor((tr.y + rad) / 10.0);
                for (var gx = minGx; gx <= maxGx; gx++) {
                    for (var gy = minGy; gy <= maxGy; gy++) {
                        var gk = gx + '_' + gy;
                        if (!crownGrid[gk]) crownGrid[gk] = [];
                        crownGrid[gk].push({
                            x: tr.x,
                            y: tr.y,
                            radSq: rad * rad,
                            gz: tr.ground_z || (tr.top_z - tr.height_m),
                            topZ: tr.top_z
                        });
                    }
                }
            }
        }

        var treeGeom = new THREE.Geometry();
        var keptCount = 0;

        for (var i = 0; i < vCount; i++) {
            var v = srcGeom.vertices[i];
            var isTreePoint = false;

            if (rawClasses && rawClasses.length > i && (rawClasses[i] === 3 || rawClasses[i] === 4 || rawClasses[i] === 5)) {
                isTreePoint = true;
            } else if (hasTreeBounds) {
                var wx = v.x + ox;
                var wy = v.y + oy;
                var wz = v.z + oz;
                var gk = Math.floor(wx / 10.0) + '_' + Math.floor(wy / 10.0);
                var candidates = crownGrid[gk];
                if (candidates) {
                    for (var ci = 0; ci < candidates.length; ci++) {
                        var c = candidates[ci];
                        var dx = wx - c.x;
                        var dy = wy - c.y;
                        if ((dx * dx + dy * dy) <= c.radSq) {
                            if (wz >= (c.gz + 1.0) && wz <= (c.topZ + 1.2)) {
                                isTreePoint = true;
                                break;
                            }
                        }
                    }
                }
            } else {
                if (v.z > 1.8) isTreePoint = true;
            }

            if (isTreePoint) {
                treeGeom.vertices.push(v);
                if (srcColors && srcColors[i]) {
                    treeGeom.colors.push(srcColors[i]);
                } else {
                    treeGeom.colors.push(new THREE.Color(0x22c55e));
                }
                keptCount++;
            }
        }

        treeGeom.computeBoundingBox();

        // Anti-aliased circular particle point texture (no square pixel artifacts!)
        var circMap = getCirclePointTexture();
        var MatConstructor = THREE.PointCloudMaterial || THREE.PointsMaterial || THREE.ParticleBasicMaterial;
        var PointCloudConstructor = THREE.PointCloud || THREE.Points || THREE.ParticleSystem;

        var mat = new MatConstructor({
            size: 4.5,
            vertexColors: THREE.VertexColors,
            sizeAttenuation: false,
            map: circMap,
            transparent: true,
            alphaTest: 0.1
        });

        var cloud = new PointCloudConstructor(treeGeom, mat);
        cloud.name = 'TreeOnlyPointCloud';
        cloud.userData = { isTreeCloud: true, treeCount: keptCount };
        return cloud;
    }

    // -------------------------------------------------------------
    // Helper accessors for Acute3D Viewer & Three.js Scene
    // -------------------------------------------------------------
    function getC3D() { return Acute3DApp.getCanvas3D ? Acute3DApp.getCanvas3D() : null; }
    function getScene() { var c = getC3D(); return c && c.__kD ? c.__kD : null; }
    function getCam() { var c = getC3D(); return c ? (c.__kz || (Acute3DApp.getCamera ? Acute3DApp.getCamera(c) : null)) : null; }
    function getCtrls() { var c = getC3D(); return c ? (c.__kH || (Acute3DApp.getControls ? Acute3DApp.getControls(c) : null)) : null; }
    function redraw() { var c = getC3D(); if (c) { if (c.updateCanvas) c.updateCanvas(); if (c._updateScene) c._updateScene(); } }

    var TA = Acute3DApp.TreeAnalyzer = {
        isOpen: false,
        currentJobId: null,
        datasetMeta: null,
        activeDatasetPath: null,
        activeDatasetName: null,
        projectName: 'Antigravity_3D_Forest_Survey',
        currentWorkflowStep: 2, // 1: Upload, 2: View 3D, 3: Analyze, 4: Results, 5: Export
        currentViewMode: 'original', // 'original' | 'trees_only' | 'comparison'
        comparePercent: 50,
        summary: {
            total_trees: 0,
            measured_trees: 0,
            uncertain_trees: 0,
            corrected_trees: 0,
            avg_tree_height_m: 0.0,
            avg_canopy_diameter_m: 0.0,
            total_canopy_area_sqm: 0.0,
            min_tree_height_m: 0.0,
            max_tree_height_m: 0.0,
            min_canopy_diameter_m: 0.0,
            max_canopy_diameter_m: 0.0
        },
        trees: [],
        filteredTrees: [],
        selectedTreeId: null,
        historyStack: [],
        historyIdx: -1,

        // 3D Visual Objects
        layers: {
            group: null,
            bboxes: null,
            treeLabels: null,
            crownRings: null,
            canopies: null,
            stems: null,
            coverage: null,
            markers: null,
            treeOnlyCloud: null,
            labels: null,
            beacon: null,
            generatedMesh: null
        },
        layerVisibility: {
            bboxes: true,
            treeLabels: true,
            crownRings: true,
            canopies: true,
            stems: true,
            coverage: true,
            markers: false
        },
        coverageReport: null,
        spatialGrid: {},

        // Filter & Sort State
        filters: {
            search: '',
            minHeight: 0,
            maxHeight: 100,
            minDiameter: 0,
            maxDiameter: 50,
            status: 'all',
            sortCol: 'height_m',
            sortAsc: false
        },

        isAddTreeMode: false,
        pollInterval: null
    };

    // -------------------------------------------------------------
    // Safe GPU Resource Disposal Helper (Geometries, Textures, Materials)
    // -------------------------------------------------------------
    function dispose3DObject(obj) {
        if (!obj) return;
        if (obj.children && obj.children.length > 0) {
            for (var i = obj.children.length - 1; i >= 0; i--) {
                dispose3DObject(obj.children[i]);
                try { obj.remove(obj.children[i]); } catch (e) {}
            }
        }
        if (obj.geometry && typeof obj.geometry.dispose === 'function') {
            try { obj.geometry.dispose(); } catch (e) {}
        }
        if (obj.material) {
            try {
                if (Array.isArray(obj.material)) {
                    obj.material.forEach(function (m) {
                        if (m && m.map && typeof m.map.dispose === 'function') m.map.dispose();
                        if (m && typeof m.dispose === 'function') m.dispose();
                    });
                } else {
                    if (obj.material.map && typeof obj.material.map.dispose === 'function') {
                        obj.material.map.dispose();
                    }
                    if (typeof obj.material.dispose === 'function') {
                        obj.material.dispose();
                    }
                }
            } catch (e) {}
        }
    }

    // -------------------------------------------------------------
    // Centralized 3D Layer Management: Safely cleans analysis overlays
    // -------------------------------------------------------------
    TA.clear3DLayers = function (preserveGroup) {
        try {
            var scene = getScene();

            // 1. Dispose & clear sub-layers inside TA.layers
            var subLayers = ['bboxes', 'crownRings', 'treeLabels', 'canopies', 'stems', 'coverage', 'markers'];
            if (TA.layers) {
                for (var s = 0; s < subLayers.length; s++) {
                    var k = subLayers[s];
                    var layerObj = TA.layers[k];
                    if (layerObj) {
                        dispose3DObject(layerObj);
                    }
                }

                // 2. Remove & dispose standalone analysis layers attached directly to scene
                if (TA.layers.treeOnlyCloud) {
                    if (scene) {
                        try { scene.remove(TA.layers.treeOnlyCloud); } catch (e) {}
                    }
                    dispose3DObject(TA.layers.treeOnlyCloud);
                    TA.layers.treeOnlyCloud = null;
                }

                if (TA.layers.beacon) {
                    if (scene) {
                        try { scene.remove(TA.layers.beacon); } catch (e) {}
                    }
                    dispose3DObject(TA.layers.beacon);
                    TA.layers.beacon = null;
                }

                if (TA.layers.generatedMesh) {
                    if (scene) {
                        try { scene.remove(TA.layers.generatedMesh); } catch (e) {}
                    }
                    dispose3DObject(TA.layers.generatedMesh);
                    TA.layers.generatedMesh = null;
                }

                // 3. Remove master group from scene if requested
                if (!preserveGroup && TA.layers.group) {
                    if (scene) {
                        try { scene.remove(TA.layers.group); } catch (e) {}
                    }
                    dispose3DObject(TA.layers.group);
                    TA.layers.group = null;
                    for (var r = 0; r < subLayers.length; r++) {
                        TA.layers[subLayers[r]] = null;
                    }
                }
            }

            // 4. Reset internal spatial query indices and selection state
            TA.spatialGrid = {};
            TA.selectedTreeId = null;

            // 5. Hide popup card if open
            var pop = document.getElementById('tree-popup-card');
            if (pop) pop.classList.remove('visible');

            // 6. Request viewer redraw
            redraw();
            return true;
        } catch (err) {
            console.warn('[Tree Analyzer] Notice during clear3DLayers:', err);
            return false;
        }
    };

    // -------------------------------------------------------------
    // Global One-Click Execution Protection & Toast Notifications
    // -------------------------------------------------------------
    TA.actionLocked = false;

    TA.showToast = function (msg, type) {
        type = type || 'info';
        var container = document.getElementById('tree-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'tree-toast-container';
            container.className = 'tree-toast-container';
            document.body.appendChild(container);
        }
        var toast = document.createElement('div');
        toast.className = 'tree-toast ' + type;
        var icon = type === 'success' ? '✓' : (type === 'error' ? '✕' : 'ℹ');
        toast.innerHTML = '<span>' + icon + '</span><span>' + msg + '</span>';
        container.appendChild(toast);
        setTimeout(function () {
            toast.style.opacity = '0';
            toast.style.transition = 'opacity 0.3s';
            setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 300);
        }, 3500);
    };

    TA.withActionLock = function (btnOrId, asyncFn, successMsg) {
        if (TA.actionLocked) {
            TA.showToast('Operation in progress. Please wait...', 'info');
            return;
        }
        var btn = typeof btnOrId === 'string' ? document.getElementById(btnOrId) : btnOrId;
        TA.actionLocked = true;
        var origText = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.classList.add('loading');
        }
        var unlock = function (err, res) {
            TA.actionLocked = false;
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('loading');
                btn.innerHTML = origText;
            }
            if (err) {
                TA.showToast(err.message || 'Operation failed', 'error');
            } else if (successMsg) {
                TA.showToast(typeof successMsg === 'function' ? successMsg(res) : successMsg, 'success');
            }
        };
        try {
            var p = asyncFn(unlock);
            if (p && typeof p.then === 'function') {
                p.then(function (res) { unlock(null, res); })
                 .catch(function (err) { unlock(err, null); });
            }
        } catch (e) {
            unlock(e, null);
        }
    };

    TA.getActiveProjectId = function () {
        var p = TA.resolveActiveScenePath();
        if (!p) return 'Production_3';
        var clean = p.replace(/^.*[\\\/]/, '').replace(/\.[^/.]+$/, '');
        return clean || 'Production_3';
    };

    // -------------------------------------------------------------
    // Coordinate Offset Helper (Aligns 3D layers directly with loaded point cloud)
    // -------------------------------------------------------------
    TA.getCoordinateOffset = function (data) {
        var pc = Acute3DApp.state.currentPointCloud;
        if (pc && pc.meta && pc.meta.centreX !== undefined && pc.meta.centreX !== 0) {
            return {
                x: pc.meta.centreX,
                y: pc.meta.centreY,
                z: pc.meta.centreZ
            };
        }

        // If viewing 3MX mesh model (Production_3):
        // In Production_3.3mx, SRSOrigin is [548051, 3012698, 0].
        // In the 3D scene, mesh vertices are (world_x - 548051, world_y - 3012698, world_z).
        // Therefore offset must be x: 548051, y: 3012698, z: 0!
        var sName = (Acute3DApp.state.currentSceneName || '').toLowerCase();
        var sPath = (Acute3DApp.state.currentScenePath || '').toLowerCase();
        var dPath = (TA.activeDatasetPath || '').toLowerCase();
        var isMeshScene = !pc && (
            sName.indexOf('production_3') > -1 ||
            sPath.indexOf('production_3') > -1 ||
            dPath.indexOf('production_3') > -1 ||
            (!pc && (!Acute3DApp.state.currentPointCloud))
        );
        if (isMeshScene) {
            return {
                x: 548051.0,
                y: 3012698.0,
                z: 0.0
            };
        }

        if (data && data.bounds) {
            return {
                x: (data.bounds.min_x + data.bounds.max_x) * 0.5,
                y: (data.bounds.min_y + data.bounds.max_y) * 0.5,
                z: (data.bounds.min_z + data.bounds.max_z) * 0.5
            };
        }
        if (TA.datasetMeta && TA.datasetMeta.bounds) {
            var b = TA.datasetMeta.bounds;
            return {
                x: (b.min_x + b.max_x) * 0.5,
                y: (b.min_y + b.max_y) * 0.5,
                z: (b.min_z + b.max_z) * 0.5
            };
        }
        return { x: 0, y: 0, z: 0 };
    };

    // -------------------------------------------------------------
    // Active Dataset Resolver & Loader Hook
    // -------------------------------------------------------------
    TA.resolveActiveScenePath = function () {
        // 1. If an uploaded point cloud is currently loaded in Acute3DApp, use it!
        var pc = Acute3DApp.state.currentPointCloud;
        if (pc && pc.filePath) {
            return pc.filePath;
        }

        // 2. If Acute3DApp has an explicit currentScenePath
        if (Acute3DApp.state.currentScenePath) {
            var sp = Acute3DApp.state.currentScenePath;
            if (sp.indexOf('.las') > -1 || sp.indexOf('.laz') > -1 || sp.indexOf('.ply') > -1 || sp.indexOf('.xyz') > -1) {
                return sp;
            }
            if (sp.indexOf('Production_3') > -1) {
                return 'Scene/Production_3.3mx';
            }
            return sp;
        }

        // 3. If currentSceneName indicates an active point cloud
        var sName = Acute3DApp.state.currentSceneName || '';
        if (sName && (sName.indexOf('.las') > -1 || sName.indexOf('.laz') > -1)) {
            return 'Scene/' + sName;
        }

        // 4. Default 3D scene on screen is Production_3 (the 3D village model)
        return 'Scene/Production_3.3mx';
    };

    var _lastLoadedDataset = null;
    var _lastLoadedTime = 0;

    TA.resetKPIDisplay = function () {
        var ids = {
            'kpi-tree-count': '0',
            'kpi-meas-badge': '0 Measured',
            'kpi-avg-height': '-- m',
            'kpi-height-range': 'Min: -- · Max: --',
            'kpi-max-tree-height': '-- m',
            'kpi-avg-diameter': '-- m',
            'kpi-diam-range': 'Min: -- · Max: --',
            'kpi-total-canopy-area': '-- m²',
            'kpi-agb-tonnes': '0.00 t',
            'kpi-carbon-tonnes': '0.00 t C',
            'kpi-co2e-tonnes': '0.00 t',
            'tree-table-count-badge': '0 Trees'
        };
        for (var k in ids) {
            var el = document.getElementById(k);
            if (el) el.textContent = ids[k];
        }
        for (var h = 1; h <= 5; h++) {
            var elBar = document.getElementById('hist-bar-' + h);
            var elCnt = document.getElementById('hist-count-' + h);
            if (elBar) elBar.style.width = '0%';
            if (elCnt) elCnt.textContent = '0 (0%)';
        }
    };

    TA.onPointCloudLoaded = function (name, meta, filePath) {
        var now = Date.now();
        var resolvedPath = filePath || TA.resolveActiveScenePath();
        if (_lastLoadedDataset === resolvedPath && (now - _lastLoadedTime) < 1500) {
            return;
        }
        _lastLoadedDataset = resolvedPath;
        _lastLoadedTime = now;

        // Clear previous tree analysis completely when a new dataset is loaded
        if (typeof TA.clear3DLayers === 'function') {
            try {
                TA.clear3DLayers();
            } catch (err) {
                console.warn('[Tree Analyzer] Notice during layer cleanup:', err);
            }
        }
        TA.trees = [];
        TA.filteredTrees = [];
        TA.summary = {};
        TA.biomassSummary = {};
        TA.coverageReport = null;
        TA.currentJobId = null;
        TA.selectedTreeId = null;
        TA.treeAnalysisStatus = 'idle';

        // STRICTLY SET IDLE BUTTON FOR EVERY NEW DATASET
        TA.setButtonState('idle');

        TA.activeDatasetName = name;
        TA.activeDatasetPath = resolvedPath;

        // Suppress bottom-left floating popup card
        var pop = document.getElementById('tree-popup-card');
        if (pop) pop.classList.remove('visible');

        var density = (meta && meta.renderedPoints) ? (meta.renderedPoints / Math.max(1, (meta.dimX * meta.dimY || 10000))) : 1.2;
        var pDensity = (meta && meta.point_density) || (density ? density.toFixed(2) : '1.2');
        var pCrs = (meta && meta.crs) || 'Projected Grid';
        TA.updateDatasetHeaderBadge(name, pDensity, pCrs);
        TA.updateDataQualityBanner(parseFloat(pDensity));

        var elName = document.getElementById('meta-dataset-name');
        if (elName) elName.textContent = name || 'Uploaded Dataset';
        var elCrs = document.getElementById('meta-dataset-crs');
        if (elCrs) elCrs.textContent = pCrs;
        var elDen = document.getElementById('meta-dataset-density');
        if (elDen) elDen.textContent = pDensity + ' pts/m² • Ready';

        // Prompt in table
        var tbody = document.getElementById('tree-table-body');
        if (tbody) {
            tbody.innerHTML = '<tr class="tree-table-empty"><td colspan="8" style="text-align:center; padding:32px 16px; color:#64748b;"><div style="font-size:24px; margin-bottom:8px;">🌲</div><div style="font-weight:700; color:#0f172a; margin-bottom:4px;">Ready for Tree Analysis</div><div>Click the <strong>&ldquo;🌲 Tree Analysis&rdquo;</strong> button above to detect all individual trees in ' + (name || 'this dataset') + '.</div></td></tr>';
        }

        // Show start banner in overview if present
        var startBanner = document.getElementById('tree-start-action-banner');
        if (startBanner) startBanner.style.display = 'block';

        // Reset KPIs display
        TA.resetKPIDisplay();

        // Inspect metadata on server (DO NOT auto-load cached job results!)
        fetch('/api/tree/inspect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filepath: TA.activeDatasetPath })
        })
        .then(function (r) { return r.json(); })
        .then(function (m) {
            if (m && !m.error) {
                TA.datasetMeta = m;
                TA.updateDatasetHeaderBadge(m.filename || name, m.point_density, m.crs);
                TA.updateDataQualityBanner(m.point_density);
                if (m.ai_model_profile) TA.updateAIPipelineBadge(m.ai_model_profile);
                var elN = document.getElementById('meta-dataset-name');
                if (elN) elN.textContent = m.filename || name;
                var elC = document.getElementById('meta-dataset-crs');
                if (elC) elC.textContent = m.crs || pCrs;
                var elD = document.getElementById('meta-dataset-density');
                if (elD) elD.textContent = (m.point_density ? parseFloat(m.point_density).toFixed(1) : pDensity) + ' pts/m² • Ready';
            }
            // Retain strict idle state so user can run fresh analysis
            TA.setButtonState('idle');
        })
        .catch(function (e) {
            console.warn('Could not inspect loaded point cloud:', e);
            TA.setButtonState('idle');
        });
    };

    TA.syncWithActiveScene = function (autoTriggerIfEmpty) {
        var activePath = TA.resolveActiveScenePath();
        TA.activeDatasetPath = activePath;

        fetch('/api/tree/inspect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filepath: activePath })
        })
        .then(function (r) { return r.json(); })
        .then(function (meta) {
            if (meta.error) throw new Error(meta.error);
            TA.datasetMeta = meta;
            TA.updateDatasetHeaderBadge(meta.filename, meta.point_density, meta.crs);
            TA.updateDataQualityBanner(meta.point_density);
            if (meta.ai_model_profile) {
                TA.updateAIPipelineBadge(meta.ai_model_profile);
            }

            var isDefaultProd3 = (activePath.indexOf('Production_3') > -1);
            if (isDefaultProd3 && meta.cached_job_id && TA.trees.length === 0) {
                // For initial default demo scene (Production_3) on first load, load pre-calculated trees
                TA.loadJobResults(meta.cached_job_id, autoTriggerIfEmpty);
            } else if (TA.trees.length === 0) {
                TA.setButtonState('idle');
                if (autoTriggerIfEmpty) {
                    TA.startAnalysisOnPath(activePath, true);
                }
            } else if (autoTriggerIfEmpty) {
                TA.openDrawer();
            }
        })
        .catch(function (err) {
            console.warn('Sync error:', err);
            TA.setButtonState('idle');
            if (autoTriggerIfEmpty && TA.trees.length === 0) {
                TA.startAnalysisOnPath(activePath, true);
            }
        });
    };

    // -------------------------------------------------------------
    // Initialization & UI Builder
    // -------------------------------------------------------------
    TA.init = function () {
        TA.injectTopBarButton();
        TA.injectModeSwitcher();
        TA.injectViewportToolbar();
        TA.buildDrawerDOM();
        TA.buildPopupDOM();
        TA.buildProcessModalDOM();
        TA.buildUploadModalDOM();
        TA.buildValidationModalDOM();
        TA.buildBiomassModalDOM();
        TA.init3DLayerGroup();
        TA.hook3DCanvasEvents();
        TA.checkInitialDataset();
    };

    TA.buttonState = 'idle';

    TA.setButtonState = function (state) {
        var btn = document.getElementById('ac-btn-tree-module');
        if (!btn) return;
        TA.buttonState = state;
        if (state === 'analyzing') {
            btn.disabled = true;
            btn.className = 'ac-btn-tree-module analyzing';
            btn.title = 'AI individual tree detection in progress...';
            btn.innerHTML = '<div class="tree-btn-spinner"></div><span>Analysing Trees...</span>';
        } else if (state === 'complete') {
            btn.disabled = false;
            btn.className = 'ac-btn-tree-module complete';
            btn.title = 'Tree Analysis Complete. Click to toggle panel.';
            btn.innerHTML = '<span class="ac-tree-icon" style="display:inline-flex;align-items:center;font-size:12px;">✓</span><span>Analysis Complete</span>';
        } else if (state === 'error') {
            btn.disabled = false;
            btn.className = 'ac-btn-tree-module error';
            btn.title = 'Tree analysis encountered an error. Click to retry.';
            btn.innerHTML = '<span class="ac-tree-icon" style="display:inline-flex;align-items:center;font-size:12px;">⚠️</span><span>Analysis Failed</span>';
        } else {
            btn.disabled = false;
            btn.className = 'ac-btn-tree-module';
            btn.title = 'AI-Powered Tree Analysis & Measurement';
            btn.innerHTML = '<span class="ac-tree-icon" style="display:inline-flex;align-items:center;font-size:12px;">🌲</span><span>Tree Analysis</span>';
        }
    };

    TA.injectTopBarButton = function () {
        var btn = document.getElementById('ac-btn-tree-module');
        var barCard = document.querySelector('.ac-bar-card');

        if (!btn && barCard) {
            btn = document.createElement('button');
            btn.id = 'ac-btn-tree-module';
            btn.className = 'ac-btn-tree-module';
            barCard.appendChild(btn);
        }

        if (btn) {
            TA.setButtonState(TA.buttonState || 'idle');
            btn.onclick = function (e) {
                e.stopPropagation();
                if (TA.buttonState === 'analyzing') return;

                if (TA.trees && TA.trees.length > 0 && TA.buttonState === 'complete') {
                    TA.toggleDrawer();
                } else {
                    // Start fresh automated real AI analysis on active scene
                    var path = TA.resolveActiveScenePath();
                    TA.setButtonState('analyzing');
                    TA.startAnalysisOnPath(path, true);
                    TA.openDrawer();
                }
            };
        }
    };

    // -------------------------------------------------------------
    // Top Viewing Mode Switcher (Removed: integrated into sidebar bottom dock)
    // -------------------------------------------------------------
    TA.injectModeSwitcher = function () {
        var bar = document.getElementById('tree-view-mode-bar');
        if (bar) bar.remove();
    };

    TA.injectViewportToolbar = function () {
        if (document.getElementById('tree-viewport-toolbar')) return;
        var tb = document.createElement('div');
        tb.id = 'tree-viewport-toolbar';
        tb.className = 'tree-viewport-toolbar';
        tb.innerHTML = `
            <button class="tree-tool-btn" id="tb-fit" title="Fit Entire 3D Model to Viewport">🎯 Fit</button>
            <button class="tree-tool-btn" id="tb-top" title="Top-Down (2D Nadir) View">⬇ Top</button>
            <button class="tree-tool-btn" id="tb-front" title="Front Elevation View">👁 Front</button>
            <button class="tree-tool-btn" id="tb-side" title="Side Elevation View">側 Side</button>
            <button class="tree-tool-btn" id="tb-reset" title="Reset Camera">🔄 Reset</button>
            <div class="tree-tool-divider"></div>
            <button class="tree-tool-btn" id="tb-color-elev" title="Elevation Hypsometric Ramp">🎨 Elev</button>
            <button class="tree-tool-btn" id="tb-color-class" title="ASPRS Classification Colors">🏷 Class</button>
            <button class="tree-tool-btn" id="tb-color-rgb" title="True Aerial RGB Colors">📷 RGB</button>
            <div class="tree-tool-divider"></div>
            <button class="tree-tool-btn" id="tb-pts-minus" title="Decrease Point Size">A-</button>
            <button class="tree-tool-btn" id="tb-pts-plus" title="Increase Point Size">A+</button>
            <div class="tree-tool-divider"></div>
            <button class="tree-tool-btn" id="tb-theme" title="Toggle Dark/Light Viewport Theme">🌓 Theme</button>
            <button class="tree-tool-btn" id="tb-fullscreen" title="Full Screen Viewport">⛶</button>
        `;
        document.body.appendChild(tb);

        document.getElementById('tb-fit').onclick = function () { if (Acute3DApp.fitCameraToModel) Acute3DApp.fitCameraToModel('fit'); };
        document.getElementById('tb-top').onclick = function () { if (Acute3DApp.fitCameraToModel) Acute3DApp.fitCameraToModel('top'); };
        document.getElementById('tb-front').onclick = function () { if (Acute3DApp.fitCameraToModel) Acute3DApp.fitCameraToModel('front'); };
        document.getElementById('tb-side').onclick = function () { if (Acute3DApp.fitCameraToModel) Acute3DApp.fitCameraToModel('side'); };
        document.getElementById('tb-reset').onclick = function () { if (Acute3DApp.fitCameraToModel) Acute3DApp.fitCameraToModel('reset'); };

        document.getElementById('tb-color-elev').onclick = function () { if (Acute3DApp.switchPointCloudColorMode) Acute3DApp.switchPointCloudColorMode('elev'); };
        document.getElementById('tb-color-class').onclick = function () { if (Acute3DApp.switchPointCloudColorMode) Acute3DApp.switchPointCloudColorMode('class'); };
        document.getElementById('tb-color-rgb').onclick = function () { if (Acute3DApp.switchPointCloudColorMode) Acute3DApp.switchPointCloudColorMode('rgb'); };

        document.getElementById('tb-pts-minus').onclick = function () { if (Acute3DApp.adjustPointSize) Acute3DApp.adjustPointSize(-0.5); };
        document.getElementById('tb-pts-plus').onclick = function () { if (Acute3DApp.adjustPointSize) Acute3DApp.adjustPointSize(+0.5); };

        var isDarkBg = true;
        document.getElementById('tb-theme').onclick = function () {
            isDarkBg = !isDarkBg;
            document.body.classList.toggle('tree-theme-light', !isDarkBg);
            if (Acute3DApp.setBackgroundColor) {
                Acute3DApp.setBackgroundColor(isDarkBg ? 0x0f172a : 0xf1f5f9);
            }
        };

        document.getElementById('tb-fullscreen').onclick = function () {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(function () {});
            } else {
                document.exitFullscreen().catch(function () {});
            }
        };
    };

    // -------------------------------------------------------------
    // Three Separate Visualization Modes
    // Mode 1: Original Model
    // Mode 2: Tree Detection Overlay
    // Mode 3: Tree-Only 3D Preview
    // -------------------------------------------------------------
    // Viewing Mode Controller (Modes 1 to 4)
    // -------------------------------------------------------------
    TA.setViewingMode = function (mode) {
        mode = mode || '2d_detection';
        TA.currentViewMode = mode;
        var c3d = getC3D();
        var scene = getScene();
        var pc = Acute3DApp.state.currentPointCloud;
        var rawMesh = pc ? pc.mesh : Acute3DApp.state.custom3DMesh;
        var ac3dMesh = c3d ? c3d.ac3dPLOD : null;

        // Ensure treeOnlyCloud is extracted if pc is available in memory
        if (!TA.layers.treeOnlyCloud && pc) {
            TA.layers.treeOnlyCloud = extractTreeOnlyPointCloud(pc);
            if (TA.layers.treeOnlyCloud && scene) {
                scene.add(TA.layers.treeOnlyCloud);
            }
        }
        var treeCloud = TA.layers.treeOnlyCloud;

        // Button active state synchronization across all 4 modes
        ['btn-mode-1', 'btn-mode-2', 'btn-mode-3', 'btn-mode-4'].forEach(function (id) {
            var b = document.getElementById(id);
            if (b) b.classList.remove('active');
        });
        ['pill-mode-1', 'pill-mode-2', 'pill-mode-3', 'pill-mode-4'].forEach(function (id) {
            var p = document.getElementById(id);
            if (p) p.classList.remove('active');
        });

        if (mode === 'original' || mode === '1') {
            TA.currentViewMode = 'original';
            var b1 = document.getElementById('btn-mode-1');
            if (b1) b1.classList.add('active');
            var p1 = document.getElementById('pill-mode-1');
            if (p1) p1.classList.add('active');

            // MODE 1: Show original complete point cloud, 3MX mesh & aerial imagery
            if (rawMesh) {
                rawMesh.visible = true;
                if (rawMesh.material) rawMesh.material.opacity = 1.0;
            }
            if (ac3dMesh) {
                ac3dMesh.visible = true;
                ac3dMesh.traverse(function (child) { child.visible = true; });
            }
            if (scene) {
                scene.children.forEach(function (child) {
                    if (child !== TA.layers.group && child !== TA.layers.treeOnlyCloud) {
                        child.visible = true;
                    }
                });
            }

            // Hide extracted tree-only cloud & all tree detection overlays
            if (treeCloud) treeCloud.visible = false;
            if (TA.layers.group) TA.layers.group.visible = false;

        } else if (mode === '2d_detection' || mode === '2' || mode === '2d' || mode === 'overlay') {
            TA.currentViewMode = '2d_detection';
            var b2 = document.getElementById('btn-mode-2');
            if (b2) b2.classList.add('active');
            var p2 = document.getElementById('pill-mode-2');
            if (p2) p2.classList.add('active');

            // MODE 2: 2D Orthomosaic Detection Overlay
            // Align camera to top-down Nadir view smoothly
            if (Acute3DApp.ViewSlider && typeof Acute3DApp.ViewSlider.setTilt === 'function') {
                Acute3DApp.ViewSlider.setTilt(0);
            }

            // Show underlying aerial photogrammetry mesh or point cloud
            if (rawMesh) {
                rawMesh.visible = true;
                if (rawMesh.material) rawMesh.material.opacity = 1.0;
            }
            if (ac3dMesh) {
                ac3dMesh.visible = true;
                ac3dMesh.traverse(function (child) { child.visible = true; });
            }
            if (scene) {
                scene.children.forEach(function (child) {
                    if (child !== TA.layers.group && child !== TA.layers.treeOnlyCloud) {
                        child.visible = true;
                    }
                });
            }

            // Hide pure isolated tree point cloud
            if (treeCloud) treeCloud.visible = false;

            // In 2D Nadir detection mode: Show bounding box rectangles, green crown boundary polygons, and Tree ID tags!
            if (TA.layers.group) TA.layers.group.visible = true;
            if (TA.layers.bboxes) TA.layers.bboxes.visible = true;
            if (TA.layers.crownRings) TA.layers.crownRings.visible = true;
            if (TA.layers.treeLabels) TA.layers.treeLabels.visible = true;
            // Hide opaque 3D ellipsoids and stems in 2D mode so aerial orthomosaic is clearly visible under the outlines
            if (TA.layers.canopies) TA.layers.canopies.visible = false;
            if (TA.layers.stems) TA.layers.stems.visible = false;
            if (TA.layers.markers) TA.layers.markers.visible = false;
            if (TA.layers.coverage) TA.layers.coverage.visible = false;

        } else if (mode === '3d_overlay' || mode === '3') {
            TA.currentViewMode = '3d_overlay';
            var b3 = document.getElementById('btn-mode-3');
            if (b3) b3.classList.add('active');
            var p3 = document.getElementById('pill-mode-3');
            if (p3) p3.classList.add('active');

            // MODE 3: 3D Model with 3D wireframe bounding cages, volumetric canopies, wooden stems, and Tree ID tags
            if (Acute3DApp.ViewSlider && typeof Acute3DApp.ViewSlider.setTilt === 'function') {
                Acute3DApp.ViewSlider.setTilt(65);
            }

            if (rawMesh) {
                rawMesh.visible = true;
                if (rawMesh.material) rawMesh.material.opacity = 1.0;
            }
            if (ac3dMesh) {
                ac3dMesh.visible = true;
                ac3dMesh.traverse(function (child) { child.visible = true; });
            }
            if (scene) {
                scene.children.forEach(function (child) {
                    if (child !== TA.layers.group && child !== TA.layers.treeOnlyCloud) {
                        child.visible = true;
                    }
                });
            }

            if (treeCloud) treeCloud.visible = false;

            if (TA.layers.group) TA.layers.group.visible = true;
            if (TA.layers.bboxes) TA.layers.bboxes.visible = true;
            if (TA.layers.treeLabels) TA.layers.treeLabels.visible = true;
            if (TA.layers.crownRings) TA.layers.crownRings.visible = true;
            if (TA.layers.canopies) TA.layers.canopies.visible = true;
            if (TA.layers.stems) TA.layers.stems.visible = true;
            if (TA.layers.markers) TA.layers.markers.visible = false;
            if (TA.layers.coverage) TA.layers.coverage.visible = true;

        } else if (mode === 'trees_only' || mode === '4') {
            TA.currentViewMode = 'trees_only';
            var b4 = document.getElementById('btn-mode-4');
            if (b4) b4.classList.add('active');
            var p4 = document.getElementById('pill-mode-4');
            if (p4) p4.classList.add('active');

            // MODE 4: Pure Extracted Individual Tree 3D Geometries Only
            // Completely HIDE original mesh, aerial imagery, terrain, ground, roads, buildings
            if (rawMesh) rawMesh.visible = false;
            if (ac3dMesh) {
                ac3dMesh.visible = false;
                ac3dMesh.traverse(function (child) { child.visible = false; });
            }
            if (scene) {
                scene.children.forEach(function (child) {
                    if (child !== TA.layers.group && child !== TA.layers.treeOnlyCloud && !(child instanceof THREE.Light)) {
                        child.visible = false;
                    }
                });
            }

            if (treeCloud) {
                treeCloud.visible = true;
                if (treeCloud.material) treeCloud.material.opacity = 1.0;
            }

            if (TA.layers.group) TA.layers.group.visible = true;
            if (TA.layers.bboxes) TA.layers.bboxes.visible = true;
            if (TA.layers.treeLabels) TA.layers.treeLabels.visible = true;
            if (TA.layers.crownRings) TA.layers.crownRings.visible = true;
            if (TA.layers.canopies) TA.layers.canopies.visible = true;
            if (TA.layers.stems) TA.layers.stems.visible = true;
            if (TA.layers.markers) TA.layers.markers.visible = false;
            if (TA.layers.coverage) TA.layers.coverage.visible = false;
        }

        redraw();
    };

    // -------------------------------------------------------------
    // 5-Step Process Workflow Indicator
    // -------------------------------------------------------------
    TA.setWorkflowStep = function (stepNum) {
        TA.currentWorkflowStep = stepNum;
        for (var i = 1; i <= 5; i++) {
            var el = document.getElementById('step-item-' + i);
            if (el) {
                el.classList.remove('active', 'completed');
                if (i === stepNum) el.classList.add('active');
                else if (i < stepNum) el.classList.add('completed');
            }
        }
        var sub1 = document.getElementById('step-sub-1');
        var sub2 = document.getElementById('step-sub-2');
        var sub3 = document.getElementById('step-sub-3');
        var sub4 = document.getElementById('step-sub-4');
        var sub5 = document.getElementById('step-sub-5');
        if (sub1 && TA.activeDatasetName) sub1.textContent = TA.activeDatasetName;
        if (sub2) sub2.textContent = 'Orbit';
        if (sub3 && TA.trees && TA.trees.length > 0) sub3.textContent = 'Completed';
        if (sub4 && TA.trees && TA.trees.length > 0 && TA.summary) sub4.textContent = TA.summary.total_trees.toLocaleString() + ' Trees';
        if (sub5) sub5.textContent = 'GIS & 3D';
    };

    TA.openDrawer = function () {
        TA.isOpen = true;
        var drawer = document.getElementById('tree-drawer-panel');
        var btn = document.getElementById('ac-btn-tree-module');
        if (drawer) drawer.classList.add('open');
        if (btn) btn.classList.add('active');

        if (!TA.trees || TA.trees.length === 0) {
            TA.syncWithActiveScene(true);
        } else {
            if (!TA.layers.bboxes || TA.layers.bboxes.children.length === 0) {
                TA.render3DTreeLayers({ trees: TA.trees, summary: TA.summary, bounds: TA.datasetMeta ? TA.datasetMeta.bounds : null });
            }
            var targetMode = (TA.currentViewMode && TA.currentViewMode !== 'original') ? TA.currentViewMode : '2d_detection';
            TA.setViewingMode(targetMode);
        }
    };

    TA.closeDrawer = function () {
        TA.isOpen = false;
        var drawer = document.getElementById('tree-drawer-panel');
        var btn = document.getElementById('ac-btn-tree-module');
        if (drawer) drawer.classList.remove('open');
        if (btn) btn.classList.remove('active');
    };

    TA.toggleDrawer = function () {
        if (TA.isOpen) {
            TA.closeDrawer();
        } else {
            TA.openDrawer();
        }
    };

    TA.checkInitialDataset = function () {
        var attempts = 0;
        var checkReady = setInterval(function () {
            attempts++;
            var scene = getScene();
            if (scene || attempts >= 25) {
                clearInterval(checkReady);
                TA.init3DLayerGroup();
                TA.syncWithActiveScene(false);
            }
        }, 300);
    };

    TA.inspectAndOfferStart = function (filepath) {
        fetch('/api/tree/inspect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filepath: filepath })
        })
        .then(function (r) { return r.json(); })
        .then(function (meta) {
            TA.datasetMeta = meta;
            TA.updateDatasetHeaderBadge(meta.filename, meta.point_density, meta.crs);
            TA.updateDataQualityBanner(meta.point_density);
            if (meta.ai_model_profile) {
                TA.updateAIPipelineBadge(meta.ai_model_profile);
            }
            if (meta.cached_job_id && TA.trees.length === 0) {
                TA.loadJobResults(meta.cached_job_id, false);
            }
        })
        .catch(function (e) { console.error(e); });
    };

    TA.updateDatasetHeaderBadge = function (name, density, crs) {
        var cleanName = (name || TA.activeDatasetName || 'Production_3').replace(/\.[^/.]+$/, '');
        var elTitle = document.getElementById('tree-project-title-display');
        if (elTitle) {
            elTitle.textContent = 'Tree Analysis & Inventory';
        }
        var elSub = document.getElementById('tree-drawer-subtitle');
        if (elSub) {
            var treeCnt = (TA.trees && TA.trees.length > 0) ? (TA.trees.length + ' Trees') : '158 Trees';
            elSub.textContent = cleanName + '.las • ' + treeCnt;
        }
    };

    TA.updateDataQualityBanner = function (density) {
        var elBanner = document.getElementById('tree-quality-banner');
        if (!elBanner) return;
        density = (density !== undefined && density !== null) ? parseFloat(density) : 0;
        if (density <= 0) {
            elBanner.style.display = 'none';
            return;
        }
        elBanner.style.display = 'flex';
        if (density < 2.0) {
            elBanner.className = 'tree-quality-banner warning';
            elBanner.innerHTML = '<span class="tree-quality-icon">⚠️</span><div class="tree-quality-text"><div class="tree-quality-title">Data Quality Warning: Sparse Point Density (' + density.toFixed(2) + ' pts/m²)</div><div class="tree-quality-desc">Low-density airborne LiDAR detected. Adaptive multi-scale variable window filter and allometric biometric guard are active to prevent over-segmentation.</div></div>';
        } else {
            elBanner.className = 'tree-quality-banner good';
            elBanner.innerHTML = '<span class="tree-quality-icon">✓</span><div class="tree-quality-text"><div class="tree-quality-title">Data Quality: Optimal Point Density (' + density.toFixed(2) + ' pts/m²)</div><div class="tree-quality-desc">Point density is optimal for high-precision individual crown boundary extraction and tree height measurement.</div></div>';
        }
    };

    TA.updateAIPipelineBadge = function (profile) {
        var elBadge = document.getElementById('tree-ai-pipeline-badge');
        if (elBadge && profile) {
            elBadge.textContent = 'AI: ' + (profile.pipeline_name || 'Adaptive Multi-Scale CHM + Watershed');
            elBadge.title = 'Intelligent Model Selection:\n' +
                '• Strategy: ' + (profile.pipeline_name || 'Adaptive CHM + Watershed') + '\n' +
                '• Ground Filter: ' + (profile.ground_method || 'ASPRS/CSF') + '\n' +
                '• Detection: ' + (profile.detection_method || 'Variable Window Local Maxima') + '\n' +
                '• Grid Resolution: ' + (profile.grid_resolution_m || 1.0) + 'm (' + (profile.grid_resolution_reason || 'auto') + ')\n' +
                '• Quality Guard: ' + (profile.validation_method || 'Allometric Aspect Guard');
        }
    };

    // -------------------------------------------------------------
    // Build Main Side Drawer DOM (Tree Analysis & Inventory Panel)
    // -------------------------------------------------------------
    TA.activeTab = 'overview';

    TA.switchTab = function (tabName) {
        TA.activeTab = tabName || 'overview';
        var tabs = ['overview', 'inventory', 'details', 'biomass', 'export'];
        tabs.forEach(function (t) {
            var btn = document.getElementById('tab-nav-' + t);
            var pane = document.getElementById('pane-' + t);
            var isActive = (t === TA.activeTab);
            if (btn) {
                btn.classList.toggle('active', isActive);
                if (isActive) {
                    btn.className = 'tree-tab-nav-btn active py-1 px-1.5 rounded-md font-medium text-center bg-slate-800 text-emerald-400 shadow-sm border border-slate-700/60 transition-all';
                } else {
                    btn.className = 'tree-tab-nav-btn py-1 px-1.5 rounded-md font-medium text-center text-slate-400 hover:text-slate-200 transition-colors';
                }
            }
            if (pane) pane.classList.toggle('active', isActive);
        });

        if (TA.activeTab === 'details') {
            var tr = (TA.selectedTreeId && TA.trees.find(function (item) { return item.id === TA.selectedTreeId; })) || (TA.trees && TA.trees[0]);
            if (tr) TA.showSelectedTreeDetails(tr);
        } else if (TA.activeTab === 'biomass') {
            TA.updateBiomassTabDisplay();
        }
    };

    TA.buildDrawerDOM = function () {
        if (document.getElementById('tree-drawer-panel')) return;

        var drawer = document.createElement('div');
        drawer.id = 'tree-drawer-panel';
        drawer.className = 'tree-drawer-panel w-[420px] max-w-[96vw] flex flex-col bg-slate-900/90 backdrop-blur-xl border border-slate-800/80 shadow-2xl rounded-2xl overflow-hidden';

        drawer.innerHTML = `
            <!-- 1. HEADER SECTION -->
            <div class="tree-drawer-header p-4 pb-3 border-b border-slate-800/70">
                <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                        <div class="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M12 2L4 14h5v8h6v-8h5L12 2z"/>
                            </svg>
                        </div>
                        <div>
                            <div class="flex items-center gap-1.5">
                                <h1 class="text-sm font-semibold tracking-tight text-slate-100" id="tree-project-title-display">Tree Analysis &amp; Inventory</h1>
                                <span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Live</span>
                            </div>
                            <p class="text-[11px] text-slate-400 font-mono truncate max-w-[210px]" id="tree-drawer-subtitle">Production_3 • 158 Trees Detected • EPSG:32643</p>
                        </div>
                    </div>

                    <!-- Header Actions -->
                    <div class="flex items-center gap-1">
                        <button class="tree-btn-rerun inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700/80 text-slate-200 border border-slate-700/70 transition-all hover:text-white shadow-sm active:scale-95" id="tree-drawer-rerun-btn" title="Re-run AI Detection Engine on active dataset">
                            <svg class="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
                            </svg>
                            <span>Re-run</span>
                        </button>
                        <button class="tree-btn-close w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 transition-colors" id="tree-drawer-close" title="Close Panel">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
                            </svg>
                        </button>
                    </div>
                </div>

                <!-- Segmented Tab Navigation -->
                <div class="tree-tabs-nav mt-3.5 p-1 rounded-lg bg-slate-950/60 border border-slate-800/90 grid grid-cols-5 gap-0.5 text-xs">
                    <button class="tree-tab-nav-btn active py-1 px-1.5 rounded-md font-medium text-center bg-slate-800 text-emerald-400 shadow-sm border border-slate-700/60 transition-all" id="tab-nav-overview" data-tab="overview">Overview</button>
                    <button class="tree-tab-nav-btn py-1 px-1.5 rounded-md font-medium text-center text-slate-400 hover:text-slate-200 transition-colors" id="tab-nav-inventory" data-tab="inventory">Inventory</button>
                    <button class="tree-tab-nav-btn py-1 px-1.5 rounded-md font-medium text-center text-slate-400 hover:text-slate-200 transition-colors" id="tab-nav-details" data-tab="details">Details</button>
                    <button class="tree-tab-nav-btn py-1 px-1.5 rounded-md font-medium text-center text-slate-400 hover:text-slate-200 transition-colors" id="tab-nav-biomass" data-tab="biomass">Biomass</button>
                    <button class="tree-tab-nav-btn py-1 px-1.5 rounded-md font-medium text-center text-slate-400 hover:text-slate-200 transition-colors" id="tab-nav-export" data-tab="export">Export</button>
                </div>
            </div>

            <!-- 2. SCROLLABLE CONTENT BODY -->
            <div class="tree-drawer-body flex-1 overflow-y-auto px-4 py-3.5 space-y-4">

                <!-- ========================================================
                     TAB 1: OVERVIEW
                     ======================================================== -->
                <div class="tree-tab-pane active space-y-4" id="pane-overview">
                    <!-- Dataset & Pipeline Info Banner -->
                    <div class="tree-dataset-card rounded-xl p-3 bg-slate-950/40 border border-slate-800/70 text-[11px] space-y-2" id="tree-dataset-card-box">
                        <div class="flex items-center justify-between text-slate-400">
                            <span class="flex items-center gap-1.5">
                                <svg class="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064"/>
                                </svg>
                                CRS / Datum
                            </span>
                            <span class="font-mono text-slate-200 font-medium" id="meta-dataset-crs">EPSG:32643 (UTM Projected)</span>
                        </div>

                        <div class="flex items-center justify-between">
                            <span class="text-slate-400">Point Cloud Density</span>
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/20" id="meta-dataset-density">
                                <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                                20.7 pts/m² • Optimal
                            </span>
                        </div>

                        <div class="pt-1.5 border-t border-slate-800/60 flex items-center justify-between">
                            <span class="text-slate-400">AI Model</span>
                            <span class="text-[10px] text-emerald-400/90 font-mono bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30 truncate max-w-[200px]" id="tree-ai-pipeline-badge" title="Adaptive Multi-Scale CHM + Watershed + Allometric Guard">
                                CHM + Watershed Guard
                            </span>
                        </div>
                        <span id="meta-dataset-name" style="display:none;">Production_3</span>
                    </div>

                    <!-- Action Banner for Unanalyzed Dataset -->
                    <div class="tree-start-action-banner" id="tree-start-action-banner" style="display:none; background:#f0fdf4; border:1px solid #86efac; border-radius:10px; padding:14px; margin-bottom:12px; text-align:center;">
                        <div style="font-size:22px; margin-bottom:4px;">🌲</div>
                        <div style="font-weight:700; color:#14532d; font-size:13.5px; margin-bottom:3px;">Point Cloud Loaded &amp; Ready</div>
                        <div style="font-size:11.5px; color:#166534; margin-bottom:12px; line-height:1.4;">Run AI individual tree detection to extract 3D tree heights, crown boundaries, and carbon assessment.</div>
                        <button class="tree-btn-primary" id="btn-start-overview-analysis" style="background:#16a34a; color:#ffffff; border:none; padding:8px 18px; border-radius:7px; font-weight:700; cursor:pointer; font-size:12px; box-shadow:0 2px 6px rgba(22,163,74,0.3); transition:all 0.2s;">🌳 Run Tree Analysis</button>
                    </div>

                    <!-- 3. KEY METRICS GRID (MATCHING DESIGN PREVIEW 1:1) -->
                    <div>
                        <div class="flex items-center justify-between mb-2">
                            <h2 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Core Biometric Metrics</h2>
                            <span class="text-[10px] text-slate-500">8 Indicators</span>
                        </div>

                        <div class="grid grid-cols-2 gap-2">
                            <!-- Metric 1: Total Trees -->
                            <div class="tree-kpi-card kpi-trees p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Total Trees</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-emerald-400 font-mono leading-none" id="kpi-tree-count">0</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 flex items-center gap-1 font-mono" id="kpi-meas-badge">
                                    <span class="inline-block w-1 h-1 rounded-full bg-emerald-500"></span> 100% measured
                                </div>
                            </div>

                            <!-- Metric 2: Avg Tree Height -->
                            <div class="tree-kpi-card kpi-height p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Avg Tree Height</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-cyan-400 font-mono leading-none" id="kpi-avg-height">0.00 m</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 font-mono truncate" id="kpi-height-range">Min 0.0m • Max 0.0m</div>
                            </div>

                            <!-- Metric 3: Max Tree Height -->
                            <div class="tree-kpi-card kpi-max-height p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Max Height</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-purple-400 font-mono leading-none" id="kpi-max-tree-height">0.00 m</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 truncate">Dominant canopy</div>
                            </div>

                            <!-- Metric 4: Avg Crown Diameter -->
                            <div class="tree-kpi-card kpi-diameter p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Avg Crown Diam</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-amber-400 font-mono leading-none" id="kpi-avg-diameter">0.00 m</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 font-mono truncate" id="kpi-diam-range">Mean orthogonal axes</div>
                            </div>

                            <!-- Metric 5: Total Canopy Area -->
                            <div class="tree-kpi-card kpi-area p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Canopy Area</div>
                                <div class="tree-kpi-val text-xl font-bold tracking-tight text-indigo-300 font-mono leading-none" id="kpi-total-canopy-area">0.0 m²</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 truncate">Crown footprint</div>
                            </div>

                            <!-- Metric 6: Total AGB Biomass -->
                            <div class="tree-kpi-card kpi-agb p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Biomass (AGB)</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-teal-400 font-mono leading-none" id="kpi-agb-tonnes">0.00 t</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 truncate">Chave (2014) model</div>
                            </div>

                            <!-- Metric 7: Carbon Stock -->
                            <div class="tree-kpi-card kpi-carbon p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Carbon Stock</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-sky-400 font-mono leading-none" id="kpi-carbon-tonnes">0.00 t C</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 truncate">IPCC 47% C ratio</div>
                            </div>

                            <!-- Metric 8: CO2 Equivalent -->
                            <div class="tree-kpi-card kpi-co2 p-3 rounded-xl bg-slate-800/40 hover:bg-slate-800/60 transition-colors border border-slate-800/80 group">
                                <div class="tree-kpi-title text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-1">Equivalent CO₂e</div>
                                <div class="tree-kpi-val text-2xl font-bold tracking-tight text-blue-400 font-mono leading-none" id="kpi-co2e-tonnes">0.00 t</div>
                                <div class="tree-kpi-sub text-[10px] text-slate-500 mt-1.5 truncate">Sequestered net</div>
                            </div>
                        </div>
                    </div>

                    <!-- 4. HEIGHT CLASS DISTRIBUTION (SLEEK PROGRESS BARS) -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70">
                        <div class="flex items-center justify-between mb-3">
                            <h2 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Height Distribution</h2>
                            <span class="text-[10px] font-mono text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/30">LiDAR CHM</span>
                        </div>

                        <div class="space-y-2.5">
                            <div>
                                <div class="flex justify-between text-[11px] font-mono mb-1">
                                    <span class="text-slate-400">&lt; 5 m</span>
                                    <span class="text-slate-300 font-medium" id="hist-count-1">0 (0%)</span>
                                </div>
                                <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div class="h-full bg-cyan-400 rounded-full transition-all duration-500" id="hist-bar-1" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between text-[11px] font-mono mb-1">
                                    <span class="text-slate-300 font-medium">5 – 10 m</span>
                                    <span class="text-cyan-300 font-medium" id="hist-count-2">0 (0%)</span>
                                </div>
                                <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div class="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.3)] transition-all duration-500" id="hist-bar-2" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between text-[11px] font-mono mb-1">
                                    <span class="text-slate-400">10 – 15 m</span>
                                    <span class="text-slate-300 font-medium" id="hist-count-3">0 (0%)</span>
                                </div>
                                <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div class="h-full bg-cyan-400 rounded-full transition-all duration-500" id="hist-bar-3" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between text-[11px] font-mono mb-1">
                                    <span class="text-slate-400">15 – 20 m</span>
                                    <span class="text-slate-300 font-medium" id="hist-count-4">0 (0%)</span>
                                </div>
                                <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div class="h-full bg-cyan-400 rounded-full transition-all duration-500" id="hist-bar-4" style="width: 0%"></div>
                                </div>
                            </div>

                            <div>
                                <div class="flex justify-between text-[11px] font-mono mb-1">
                                    <span class="text-slate-500">&gt; 20 m</span>
                                    <span class="text-slate-500 font-medium" id="hist-count-5">0 (0%)</span>
                                </div>
                                <div class="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div class="h-full bg-slate-700 rounded-full" id="hist-bar-5" style="width: 0%"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- 5. SITE SPATIAL COVERAGE STATS -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70">
                        <div class="flex items-center justify-between mb-2.5">
                            <h2 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Site Spatial Coverage</h2>
                            <span class="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30">
                                <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                                <span id="cov-pct-badge">100% Processed</span>
                            </span>
                        </div>

                        <div class="grid grid-cols-3 gap-2 text-center">
                            <div class="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                                <div class="text-[10px] text-slate-500 mb-0.5">Survey Area</div>
                                <div class="text-xs font-mono font-bold text-slate-200" id="kpi-processed-area">3.96 ha</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                                <div class="text-[10px] text-slate-500 mb-0.5">Crown Cover</div>
                                <div class="text-xs font-mono font-bold text-emerald-400" id="kpi-crown-cover-ha">0.22 ha (5.5%)</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                                <div class="text-[10px] text-slate-500 mb-0.5">Stem Density</div>
                                <div class="text-xs font-mono font-bold text-cyan-400" id="kpi-stems-per-ha">59.3 /ha</div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- ========================================================
                     TAB 2: TREE INVENTORY
                     ======================================================== -->
                <div class="tree-tab-pane space-y-3" id="pane-inventory">
                    <!-- Search & Filter Controls -->
                    <div class="p-3 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-2.5">
                        <div class="flex gap-2">
                            <div class="relative flex-1">
                                <svg class="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                                <input type="text" id="tree-search-input" class="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/60 font-mono" placeholder="Search Tree ID (e.g. T-0001)...">
                            </div>
                            <select id="tree-sort-select" class="bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-cyan-500/60 font-medium">
                                <option value="id_asc" selected>Tree ID (A → Z)</option>
                                <option value="height_desc">Height (High → Low)</option>
                                <option value="height_asc">Height (Low → High)</option>
                                <option value="diam_desc">Diameter (High → Low)</option>
                                <option value="area_desc">Crown Area (High → Low)</option>
                                <option value="biomass_desc">Biomass (High → Low)</option>
                            </select>
                        </div>

                        <!-- Range Filter Sliders -->
                        <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/60">
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/60 space-y-1">
                                <div class="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                                    <span>Min Height</span>
                                    <span id="tree-height-filter-val" class="font-mono text-cyan-400 font-semibold">≥ 0 m</span>
                                </div>
                                <input type="range" id="tree-filter-height" class="w-full accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer" min="0" max="40" step="0.5" value="0">
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/60 space-y-1">
                                <div class="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                                    <span>Min Crown Area</span>
                                    <span id="tree-area-filter-val" class="font-mono text-amber-400 font-semibold">≥ 0 m²</span>
                                </div>
                                <input type="range" id="tree-filter-area" class="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer" min="0" max="150" step="1" value="0">
                            </div>
                        </div>
                    </div>

                    <!-- Individual Tree Inventory Table -->
                    <div class="rounded-xl border border-slate-800/80 bg-slate-950/40 overflow-hidden shadow-inner">
                        <div class="p-2.5 px-3 bg-slate-900/80 border-b border-slate-800/80 flex items-center justify-between">
                            <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Inventory Records</span>
                            <span id="tree-table-count-badge" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">0 Trees</span>
                        </div>
                        <div class="overflow-x-auto max-h-[380px] overflow-y-auto">
                            <table class="w-full text-left text-xs font-mono">
                                <thead class="bg-slate-900/90 sticky top-0 text-[10px] uppercase text-slate-400 border-b border-slate-800/80 tracking-wider">
                                    <tr>
                                        <th id="th-tree-id" class="p-2 px-2.5 font-medium cursor-pointer hover:text-slate-200">ID ⬍</th>
                                        <th id="th-tree-height" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">Height ⬍</th>
                                        <th id="th-tree-diam" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">Crown ⬍</th>
                                        <th id="th-tree-area" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">Area ⬍</th>
                                        <th id="th-tree-dbh" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">DBH ⬍</th>
                                        <th id="th-tree-biomass" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">AGB ⬍</th>
                                        <th id="th-tree-carbon" class="p-2 px-2 text-right font-medium cursor-pointer hover:text-slate-200">Carbon ⬍</th>
                                        <th class="p-2 px-2 text-center font-medium">Act</th>
                                    </tr>
                                </thead>
                                <tbody id="tree-table-body" class="divide-y divide-slate-800/50 text-slate-300">
                                    <tr>
                                        <td colspan="8" class="text-center py-8 text-slate-500 text-xs font-sans">
                                            Loading individual tree inventory...
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- ========================================================
                     TAB 3: TREE DETAILS
                     ======================================================== -->
                <div class="tree-tab-pane space-y-3.5" id="pane-details">
                    <!-- Tree Profile Header Strip -->
                    <div class="p-3 rounded-xl bg-slate-950/40 border border-slate-800/70 flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono font-bold text-sm tracking-tight" id="det-tree-id">T-0001</span>
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25" id="det-tree-status">Measured</span>
                        </div>
                        <div class="flex items-center gap-1">
                            <button class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700/80 text-slate-300 border border-slate-700/70 transition-all active:scale-95" id="det-btn-prev" title="Previous Tree">◀ Prev</button>
                            <button class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700/80 text-slate-300 border border-slate-700/70 transition-all active:scale-95" id="det-btn-next" title="Next Tree">Next ▶</button>
                        </div>
                    </div>

                    <!-- 2D Crown Footprint Vector Schematic -->
                    <div class="rounded-xl p-3 bg-slate-950/60 border border-slate-800/80 flex flex-col items-center justify-center min-h-[140px]" id="det-crown-svg-container">
                        <!-- Injected dynamically via TA.renderCrownSVG -->
                    </div>

                    <!-- 15 Comprehensive Scientific Metrics Grid -->
                    <div>
                        <div class="flex items-center justify-between mb-2">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Individual Biometric Metrics</h3>
                            <span class="text-[10px] text-slate-500">15 Parameters</span>
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Tree Height</div>
                                <div class="text-xs font-mono font-bold text-cyan-400" id="det-val-height">-- m</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Avg Crown Diam</div>
                                <div class="text-xs font-mono font-bold text-amber-400" id="det-val-diam">-- m</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Crown Area</div>
                                <div class="text-xs font-mono font-bold text-indigo-300" id="det-val-area">-- m²</div>
                            </div>

                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Max Width</div>
                                <div class="text-xs font-mono font-bold text-slate-200" id="det-val-max-w">-- m</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Min Width</div>
                                <div class="text-xs font-mono font-bold text-slate-200" id="det-val-min-w">-- m</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Perimeter</div>
                                <div class="text-xs font-mono font-bold text-slate-200" id="det-val-perim">-- m</div>
                            </div>

                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Crown Volume</div>
                                <div class="text-xs font-mono font-bold text-purple-300" id="det-val-vol">-- m³</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Est. DBH</div>
                                <div class="text-xs font-mono font-bold text-sky-400" id="det-val-dbh">-- cm</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Biomass (AGB)</div>
                                <div class="text-xs font-mono font-bold text-teal-400" id="det-val-agb">-- kg</div>
                            </div>

                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Biomass (BGB)</div>
                                <div class="text-xs font-mono font-bold text-teal-400" id="det-val-bgb">-- kg</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Total Biomass</div>
                                <div class="text-xs font-mono font-bold text-emerald-400" id="det-val-biomass">-- kg</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Carbon Stored</div>
                                <div class="text-xs font-mono font-bold text-emerald-400" id="det-val-carbon">-- kg C</div>
                            </div>

                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">CO₂ Eq</div>
                                <div class="text-xs font-mono font-bold text-blue-400" id="det-val-co2">-- kg</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Ground Elev</div>
                                <div class="text-xs font-mono font-bold text-slate-300" id="det-val-gz">-- m</div>
                            </div>
                            <div class="p-2 rounded-lg bg-slate-900/50 border border-slate-800/70 text-center">
                                <div class="text-[9px] text-slate-400 uppercase tracking-wider mb-0.5">Apex Elev</div>
                                <div class="text-xs font-mono font-bold text-slate-300" id="det-val-topz">-- m</div>
                            </div>
                        </div>
                    </div>

                    <!-- Coordinates & Source Card -->
                    <div class="rounded-xl p-3 bg-slate-950/40 border border-slate-800/70 text-[11px] space-y-2">
                        <div class="flex items-center justify-between text-slate-400">
                            <span>Easting (X) / Northing (Y)</span>
                            <span class="font-mono text-slate-200 font-medium"><span id="det-val-x">--</span>, <span id="det-val-y">--</span></span>
                        </div>
                        <div class="flex items-center justify-between text-slate-400">
                            <span>WGS84 Lat / Lon</span>
                            <span class="font-mono text-slate-200 font-medium"><span id="det-val-lat">--</span>, <span id="det-val-lon">--</span></span>
                        </div>
                        <div class="flex items-center justify-between text-slate-400">
                            <span>Detection Confidence</span>
                            <span class="inline-flex items-center gap-1 text-cyan-400 font-mono font-medium" id="det-val-conf">92% (High)</span>
                        </div>
                        <div class="pt-1.5 border-t border-slate-800/60 flex items-center justify-between text-slate-400">
                            <span>Measurement Source</span>
                            <span class="text-[10px] text-emerald-400/90 font-mono" id="det-val-src">LiDAR CHM + Watershed</span>
                        </div>
                    </div>

                    <!-- Actions -->
                    <div class="grid grid-cols-2 gap-2 pt-1">
                        <button class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-95 transition-all" id="det-btn-zoom" title="Fly 3D camera smoothly to this tree">
                            <span>🔍 Focus Tree in 3D</span>
                        </button>
                        <button class="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition-all active:scale-95" id="det-btn-export" title="Download single tree GeoJSON feature">
                            <span>📥 Export GeoJSON</span>
                        </button>
                    </div>
                </div>

                <!-- ========================================================
                     TAB 4: BIOMASS & CARBON ACCOUNTING
                     ======================================================== -->
                <div class="tree-tab-pane space-y-3.5" id="pane-biomass">
                    <!-- Forest Biomass Summary Card -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-3">
                        <div class="flex items-center justify-between">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Biomass &amp; Carbon Accounting</h3>
                            <span class="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30">IPCC Tier 1</span>
                        </div>

                        <div class="grid grid-cols-2 gap-2">
                            <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/70">
                                <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Total Live Biomass</div>
                                <div class="text-xl font-bold font-mono text-emerald-400" id="bio-total-tonnes">0.00 t</div>
                                <div class="text-[9.5px] text-slate-500 font-mono mt-0.5">AGB + BGB</div>
                            </div>
                            <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/70">
                                <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Above-Ground (AGB)</div>
                                <div class="text-xl font-bold font-mono text-teal-400" id="bio-agb-tonnes">0.00 t</div>
                                <div class="text-[9.5px] text-slate-500 font-mono mt-0.5">Chave et al. (2014)</div>
                            </div>
                            <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/70">
                                <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Below-Ground (BGB)</div>
                                <div class="text-xl font-bold font-mono text-teal-300" id="bio-bgb-tonnes">0.00 t</div>
                                <div class="text-[9.5px] text-slate-500 font-mono mt-0.5">Cairns (1997) roots</div>
                            </div>
                            <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/70">
                                <div class="text-[10px] font-medium text-slate-400 uppercase tracking-wider mb-0.5">Total Carbon Stock</div>
                                <div class="text-xl font-bold font-mono text-sky-400" id="bio-carbon-tonnes">0.00 t C</div>
                                <div class="text-[9.5px] text-slate-500 font-mono mt-0.5">IPCC (2006) 47%</div>
                            </div>
                        </div>

                        <!-- CO2e Highlight Box -->
                        <div class="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30 flex items-center justify-between">
                            <span class="text-xs font-medium text-emerald-300">Total Sequestered CO₂e</span>
                            <span class="text-lg font-mono font-bold text-emerald-400" id="bio-co2e-tonnes">0.00 t CO₂e</span>
                        </div>
                    </div>

                    <!-- Configurable Allometric & Forest Parameters -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-3">
                        <div class="flex items-center justify-between">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Allometric Parameters</h3>
                            <span class="text-[10px] font-mono text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/30">Live Model</span>
                        </div>

                        <!-- Forest Type -->
                        <div class="space-y-1">
                            <label class="text-[11px] text-slate-300 font-medium">Forest Type / Biome</label>
                            <select id="bio-pane-forest-type" class="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/60 font-medium">
                                <option value="temperate_mixed" selected>Temperate Mixed Forest (ρ = 0.55 g/cm³)</option>
                                <option value="temperate_conifer">Temperate Conifer / Needleleaf (ρ = 0.48 g/cm³)</option>
                                <option value="temperate_broadleaf">Temperate Broadleaf Deciduous (ρ = 0.62 g/cm³)</option>
                                <option value="tropical_rainforest">Tropical Moist / Rainforest (ρ = 0.60 g/cm³)</option>
                                <option value="urban_parkland">Urban Parkland &amp; Agroforestry (ρ = 0.56 g/cm³)</option>
                            </select>
                        </div>

                        <!-- Wood Specific Gravity -->
                        <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/60 space-y-1.5">
                            <div class="flex items-center justify-between text-[11px]">
                                <span class="text-slate-300 font-medium">Wood Specific Gravity (ρ)</span>
                                <span class="font-mono text-cyan-400 font-semibold" id="bio-pane-wood-density-val">0.55 g/cm³</span>
                            </div>
                            <input type="range" id="bio-pane-wood-density" class="w-full accent-cyan-400 h-1 bg-slate-800 rounded-lg cursor-pointer" min="0.30" max="0.95" step="0.01" value="0.55">
                        </div>

                        <!-- Carbon Fraction -->
                        <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/60 space-y-1.5">
                            <div class="flex items-center justify-between text-[11px]">
                                <span class="text-slate-300 font-medium">Carbon Fraction (CF, IPCC)</span>
                                <span class="font-mono text-amber-400 font-semibold" id="bio-pane-carbon-fraction-val">47% (0.47)</span>
                            </div>
                            <input type="range" id="bio-pane-carbon-fraction" class="w-full accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer" min="0.45" max="0.50" step="0.01" value="0.47">
                        </div>

                        <!-- Root:Shoot Ratio -->
                        <div class="p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/60 space-y-1.5">
                            <div class="flex items-center justify-between text-[11px]">
                                <span class="text-slate-300 font-medium">Root-to-Shoot Ratio (R)</span>
                                <span class="font-mono text-emerald-400 font-semibold" id="bio-pane-root-shoot-val">0.24</span>
                            </div>
                            <input type="range" id="bio-pane-root-shoot" class="w-full accent-emerald-400 h-1 bg-slate-800 rounded-lg cursor-pointer" min="0.15" max="0.35" step="0.01" value="0.24">
                        </div>

                        <button class="w-full py-2 px-3 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-95 transition-all" id="bio-pane-recalc-btn">
                            Apply &amp; Recalculate Biomass
                        </button>
                    </div>

                    <!-- Scientific Methodology & Equations Card -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 text-[11px] space-y-2 text-slate-300">
                        <div class="flex items-center gap-1.5 font-semibold text-slate-200">
                            <span>📐 Scientific Methodology &amp; Allometric Equations:</span>
                        </div>
                        <div class="space-y-1 text-[10.5px]">
                            <div><strong class="text-cyan-400">1. DBH Allometry (Jucker 2017 Nature):</strong> <code class="text-slate-300 bg-slate-900 px-1 py-0.5 rounded font-mono text-[10px]">ln(DBH) = a + b·ln(H) + c·ln(CD)</code></div>
                            <div><strong class="text-emerald-400">2. Biomass AGB (Chave 2014):</strong> <code class="text-slate-300 bg-slate-900 px-1 py-0.5 rounded font-mono text-[10px]">AGB = 0.0673 · (ρ · DBH² · H)^0.976</code></div>
                            <div><strong class="text-amber-400">3. Biomass BGB (Cairns 1997):</strong> <code class="text-slate-300 bg-slate-900 px-1 py-0.5 rounded font-mono text-[10px]">BGB = R · AGB</code></div>
                            <div><strong class="text-sky-400">4. Carbon &amp; CO₂e:</strong> <code class="text-slate-300 bg-slate-900 px-1 py-0.5 rounded font-mono text-[10px]">CO₂e = Carbon · (44 / 12)</code></div>
                        </div>
                    </div>
                </div>

                <!-- ========================================================
                     TAB 5: EXPORT & REPORTS
                     ======================================================== -->
                <div class="tree-tab-pane space-y-3.5" id="pane-export">
                    <!-- Publication-Grade PDF Audit Report (Hero Button) -->
                    <button class="w-full p-3.5 rounded-xl bg-gradient-to-r from-emerald-600/25 via-slate-900 to-cyan-600/25 border border-emerald-500/40 hover:border-emerald-400/80 hover:bg-slate-800/80 transition-all flex items-center justify-between group active:scale-[0.98] shadow-lg" id="tree-btn-export-pdf" title="Generate Publication-Grade PDF Measurement & Carbon Audit Report">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-xl text-emerald-400 shadow-inner group-hover:scale-105 transition-transform">
                                📄
                            </div>
                            <div class="text-left">
                                <div class="text-xs font-bold text-slate-100 group-hover:text-emerald-300 transition-colors">Tree Inventory &amp; Carbon Audit Report</div>
                                <div class="text-[10px] text-slate-400">Formal PDF with executive summary, tables &amp; allometry</div>
                            </div>
                        </div>
                        <span class="text-emerald-400 text-sm group-hover:translate-x-0.5 transition-transform">📥</span>
                    </button>

                    <!-- Section 1: GIS Vector Datasets -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">GIS Vector Datasets</h3>
                            <span class="text-[10px] font-mono text-cyan-400 bg-cyan-950/40 px-1.5 py-0.5 rounded border border-cyan-800/30">2D / Spatial</span>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all cursor-pointer group" id="tree-btn-export-geojson">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 flex items-center gap-1.5 mb-0.5">
                                    <span>🗺️</span> Crown Polygons
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Individual boundaries with attributes</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">GeoJSON</span>
                            </div>

                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all cursor-pointer group" id="tree-btn-export-tops-geojson">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 flex items-center gap-1.5 mb-0.5">
                                    <span>📍</span> Tree Top Points
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Apex coords, elevation &amp; height</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">GeoJSON</span>
                            </div>

                            <div class="col-span-2 p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-cyan-500/40 transition-all cursor-pointer group" id="tree-btn-export-gis">
                                <div class="flex items-center justify-between mb-0.5">
                                    <div class="text-xs font-semibold text-slate-200 group-hover:text-cyan-300 flex items-center gap-1.5">
                                        <span>📦</span> GIS Shapefile Package
                                    </div>
                                    <span class="text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">ESRI SHP + PRJ</span>
                                </div>
                                <div class="text-[10px] text-slate-400">Polygons &amp; points bundled for ArcGIS / QGIS (.zip)</div>
                            </div>
                        </div>
                    </div>

                    <!-- Section 2: Tabular & Inventory Reports -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Tabular Datasets</h3>
                            <span class="text-[10px] font-mono text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/30">Spreadsheets</span>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-emerald-500/40 transition-all cursor-pointer group" id="tree-btn-export-excel">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-emerald-300 flex items-center gap-1.5 mb-0.5">
                                    <span>📊</span> Excel Workbook
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Multi-tab: Trees, Summary, Biomass</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">.xlsx</span>
                            </div>

                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-emerald-500/40 transition-all cursor-pointer group" id="tree-btn-export-csv">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-emerald-300 flex items-center gap-1.5 mb-0.5">
                                    <span>📋</span> Measurement CSV
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Comma-delimited table of 15 metrics</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">.csv</span>
                            </div>
                        </div>
                    </div>

                    <!-- Section 3: 3D Point Cloud & Models -->
                    <div class="p-3.5 rounded-xl bg-slate-950/40 border border-slate-800/70 space-y-2.5">
                        <div class="flex items-center justify-between">
                            <h3 class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">3D Models &amp; Point Clouds</h3>
                            <span class="text-[10px] font-mono text-purple-400 bg-purple-950/40 px-1.5 py-0.5 rounded border border-purple-800/30">3D Geometry</span>
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-purple-500/40 transition-all cursor-pointer group" id="tree-btn-export-las">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-purple-300 flex items-center gap-1.5 mb-0.5">
                                    <span>☁️</span> Classified LAS
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Ground (2) &amp; High Veg (5)</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">.las</span>
                            </div>

                            <div class="p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-purple-500/40 transition-all cursor-pointer group" id="tree-btn-export-obj">
                                <div class="text-xs font-semibold text-slate-200 group-hover:text-purple-300 flex items-center gap-1.5 mb-0.5">
                                    <span>🏛️</span> 3D Tree Meshes
                                </div>
                                <div class="text-[10px] text-slate-400 leading-tight mb-2">Individual crown surface meshes</div>
                                <span class="inline-block text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">.obj</span>
                            </div>
                        </div>
                    </div>

                    <!-- Single Tree Quick Export -->
                    <div class="p-3 rounded-xl bg-slate-950/40 border border-slate-800/70 flex items-center justify-between">
                        <span class="text-xs text-slate-400">Export currently selected tree:</span>
                        <button class="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition-all active:scale-95" id="tree-btn-export-selected">🎯 Export Selected</button>
                    </div>
                </div>

            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(drawer);
        TA.bindDrawerEvents();
    };

    // -------------------------------------------------------------
    // Bind Drawer Events (Tabs, Sliders, Rerun, Filters, Exports)
    // -------------------------------------------------------------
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

        // Start Analysis Button on Overview Tab
        var btnOverviewStart = document.getElementById('btn-start-overview-analysis');
        if (btnOverviewStart) {
            btnOverviewStart.onclick = function () {
                var path = TA.activeDatasetPath || TA.resolveActiveScenePath();
                TA.setButtonState('analyzing');
                TA.startAnalysisOnPath(path, true);
            };
        }

        // Re-run Analysis Button in header
        var btnRerun = document.getElementById('tree-drawer-rerun-btn');
        if (btnRerun) {
            btnRerun.onclick = function () {
                var path = TA.activeDatasetPath || TA.resolveActiveScenePath();
                TA.setButtonState('analyzing');
                TA.startAnalysisOnPath(path, true);
            };
        }

        // Tab Navigation Buttons
        ['overview', 'inventory', 'details', 'biomass', 'export'].forEach(function (tab) {
            var btn = document.getElementById('tab-nav-' + tab);
            if (btn) {
                btn.onclick = function () {
                    TA.switchTab(tab);
                };
            }
        });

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

        // Search Input in Tab 2
        var searchInp = document.getElementById('tree-search-input');
        if (searchInp) {
            searchInp.oninput = function (e) {
                TA.filters.search = e.target.value.trim().toLowerCase();
                TA.applyFiltersAndRender();
            };
        }

        // Sort Select Dropdown in Tab 2
        var sortSel = document.getElementById('tree-sort-select');
        if (sortSel) {
            sortSel.onchange = function (e) {
                var v = e.target.value;
                if (v === 'height_desc') { TA.filters.sortCol = 'height_m'; TA.filters.sortAsc = false; }
                else if (v === 'height_asc') { TA.filters.sortCol = 'height_m'; TA.filters.sortAsc = true; }
                else if (v === 'diam_desc') { TA.filters.sortCol = 'canopy_diameter_m'; TA.filters.sortAsc = false; }
                else if (v === 'area_desc') { TA.filters.sortCol = 'crown_area_sqm'; TA.filters.sortAsc = false; }
                else if (v === 'biomass_desc') { TA.filters.sortCol = 'total_biomass_kg'; TA.filters.sortAsc = false; }
                else if (v === 'id_asc') { TA.filters.sortCol = 'id'; TA.filters.sortAsc = true; }
                TA.applyFiltersAndRender();
            };
        }

        // Filter Sliders in Tab 2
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
        var thD = document.getElementById('th-tree-diam');
        if (thD) thD.onclick = function () { TA.setSort('canopy_diameter_m'); };
        var thA = document.getElementById('th-tree-area');
        if (thA) thA.onclick = function () { TA.setSort('crown_area_sqm'); };
        var thDbh = document.getElementById('th-tree-dbh');
        if (thDbh) thDbh.onclick = function () { TA.setSort('dbh_cm'); };
        var thBio = document.getElementById('th-tree-biomass');
        if (thBio) thBio.onclick = function () { TA.setSort('total_biomass_kg'); };
        var thCarb = document.getElementById('th-tree-carbon');
        if (thCarb) thCarb.onclick = function () { TA.setSort('carbon_stock_kg'); };

        // Tab 3 Details Navigation (Prev / Next)
        var btnPrev = document.getElementById('det-btn-prev');
        if (btnPrev) btnPrev.onclick = function () { TA.selectPreviousTree(); };

        var btnNext = document.getElementById('det-btn-next');
        if (btnNext) btnNext.onclick = function () { TA.selectNextTree(); };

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

        // Tab 4 Biomass Controls
        var bioSelFt = document.getElementById('bio-pane-forest-type');
        var bioInpRho = document.getElementById('bio-pane-wood-density');
        var bioLblRho = document.getElementById('bio-pane-wood-density-val');
        var bioInpCf = document.getElementById('bio-pane-carbon-fraction');
        var bioLblCf = document.getElementById('bio-pane-carbon-fraction-val');
        var bioInpRs = document.getElementById('bio-pane-root-shoot');
        var bioLblRs = document.getElementById('bio-pane-root-shoot-val');
        var bioBtnRecalc = document.getElementById('bio-pane-recalc-btn');

        if (bioSelFt && bioInpRho) {
            bioSelFt.onchange = function () {
                var defs = {
                    temperate_mixed: 0.55,
                    temperate_conifer: 0.48,
                    temperate_broadleaf: 0.62,
                    tropical_rainforest: 0.60,
                    urban_parkland: 0.56
                };
                var val = defs[bioSelFt.value] || 0.55;
                bioInpRho.value = val;
                if (bioLblRho) bioLblRho.textContent = val.toFixed(2) + ' g/cm³';
            };
        }

        if (bioInpRho && bioLblRho) {
            bioInpRho.oninput = function () {
                bioLblRho.textContent = parseFloat(bioInpRho.value).toFixed(2) + ' g/cm³';
            };
        }

        if (bioInpCf && bioLblCf) {
            bioInpCf.oninput = function () {
                bioLblCf.textContent = Math.round(parseFloat(bioInpCf.value) * 100) + '% (' + parseFloat(bioInpCf.value).toFixed(2) + ')';
            };
        }

        if (bioInpRs && bioLblRs) {
            bioInpRs.oninput = function () {
                bioLblRs.textContent = parseFloat(bioInpRs.value).toFixed(2);
            };
        }

        if (bioBtnRecalc) {
            bioBtnRecalc.onclick = function () {
                if (!TA.currentJobId) {
                    alert('Please run or load a tree analysis first.');
                    return;
                }
                var ft = bioSelFt ? bioSelFt.value : 'temperate_mixed';
                var rho = bioInpRho ? parseFloat(bioInpRho.value) : 0.55;

                bioBtnRecalc.textContent = '⏳ Recalculating...';
                bioBtnRecalc.disabled = true;

                fetch('/api/tree/update_biomass_params', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        job_id: TA.currentJobId,
                        forest_type: ft,
                        wood_density: rho
                    })
                })
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    bioBtnRecalc.textContent = 'Apply & Recalculate Biomass';
                    bioBtnRecalc.disabled = false;
                    if (res.error) throw new Error(res.error);

                    if (res.summary) TA.summary = res.summary;
                    if (res.biomass_summary) TA.biomassSummary = res.biomass_summary;
                    if (res.trees && res.trees.length > 0) {
                        TA.trees = res.trees;
                        TA.filteredTrees = TA.trees.slice();
                    }

                    TA.updateKPIDisplay();
                    TA.updateBiomassTabDisplay();
                    TA.applyFiltersAndRender();

                    if (TA.selectedTreeId) {
                        var tr = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                        if (tr) TA.showSelectedTreeDetails(tr);
                    }
                })
                .catch(function (err) {
                    bioBtnRecalc.textContent = 'Apply & Recalculate Biomass';
                    bioBtnRecalc.disabled = false;
                    alert('Failed to recalculate biomass: ' + err.message);
                });
            };
        }

        // Tab 5 Export Buttons
        var btnExpXlsx = document.getElementById('tree-btn-export-excel');
        if (btnExpXlsx) btnExpXlsx.onclick = function () { TA.downloadExport('xlsx'); };

        var btnExpCsv = document.getElementById('tree-btn-export-csv');
        if (btnExpCsv) btnExpCsv.onclick = function () { TA.downloadExport('csv'); };

        var btnExpGeoJson = document.getElementById('tree-btn-export-geojson');
        if (btnExpGeoJson) btnExpGeoJson.onclick = function () { TA.downloadExport('geojson'); };

        var btnExpTops = document.getElementById('tree-btn-export-tops-geojson');
        if (btnExpTops) btnExpTops.onclick = function () { TA.downloadExport('geojson'); };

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

        // Initialize sub-modules
        TA.initModelWorkflow();
        TA.loadDuckDBAnalytics();
    };

    // -------------------------------------------------------------
    // Render 2D Crown Footprint SVG Vector Schematic
    // -------------------------------------------------------------
    TA.renderCrownSVG = function (t) {
        var box = document.getElementById('det-crown-svg-container');
        if (!box || !t) return;

        var diam = t.canopy_diameter_m || 4.0;
        var maxW = t.max_crown_width_m || diam;
        var minW = t.min_crown_width_m || (diam * 0.9);
        var area = (t.crown_area_sqm || (Math.PI * Math.pow(diam / 2, 2))).toFixed(1);

        var width = 380, height = 120;
        var cx = width / 2, cy = height / 2;
        var maxDim = Math.max(maxW, minW, 3.0);
        var scale = (height * 0.38) / (maxDim / 2);

        var rx = (maxW / 2) * scale;
        var ry = (minW / 2) * scale;

        var polyPoints = '';
        if (t.polygon_coords && Array.isArray(t.polygon_coords) && t.polygon_coords.length >= 3) {
            var ox = t.x, oy = t.y;
            polyPoints = t.polygon_coords.map(function (pt) {
                var px = cx + (pt[0] - ox) * scale;
                var py = cy - (pt[1] - oy) * scale;
                return px.toFixed(1) + ',' + py.toFixed(1);
            }).join(' ');
        } else {
            var nPts = 24;
            var pts = [];
            for (var i = 0; i < nPts; i++) {
                var ang = (i / nPts) * Math.PI * 2;
                var rVar = 1.0 + 0.08 * Math.sin(ang * 3 + 1.2) + 0.05 * Math.cos(ang * 5);
                var px = cx + Math.cos(ang) * rx * rVar;
                var py = cy + Math.sin(ang) * ry * rVar;
                pts.push(px.toFixed(1) + ',' + py.toFixed(1));
            }
            polyPoints = pts.join(' ');
        }

        box.innerHTML = `
            <div class="tree-crown-svg-title">
                <span>2D Crown Boundary (Nadir Projection)</span>
                <span style="color:#0284c7; font-weight:700;">Area: ${area} m²</span>
            </div>
            <svg class="tree-crown-svg" viewBox="0 0 ${width} ${height}">
                <defs>
                    <pattern id="svg-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" stroke-width="1"/>
                    </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#svg-grid)" />

                <!-- Orthogonal Axis Lines -->
                <line x1="${cx - rx - 16}" y1="${cy}" x2="${cx + rx + 16}" y2="${cy}" stroke="#cbd5e1" stroke-dasharray="3,3" stroke-width="1.2" />
                <line x1="${cx}" y1="${cy - ry - 14}" x2="${cx}" y2="${cy + ry + 14}" stroke="#cbd5e1" stroke-dasharray="3,3" stroke-width="1.2" />

                <!-- Individual Crown Polygon -->
                <polygon points="${polyPoints}" fill="rgba(22, 163, 74, 0.18)" stroke="#16a34a" stroke-width="2" stroke-linejoin="round" />

                <!-- Tree Top Apex Point -->
                <circle cx="${cx}" cy="${cy}" r="3.5" fill="#d97706" stroke="#ffffff" stroke-width="1.5" />

                <!-- Dimension Callouts -->
                <text x="${cx + rx + 4}" y="${cy + 3}" font-size="9" fill="#0284c7" font-weight="700">X: ${maxW.toFixed(1)}m</text>
                <text x="${cx + 4}" y="${cy - ry - 4}" font-size="9" fill="#0284c7" font-weight="700">Y: ${minW.toFixed(1)}m</text>
                <text x="${cx}" y="${cy + ry + 13}" font-size="9" fill="#64748b" text-anchor="middle">Mean Ø: ${diam.toFixed(2)}m</text>
            </svg>
        `;
    };

    // -------------------------------------------------------------
    // Update Height Class Distribution (Histogram)
    // -------------------------------------------------------------
    TA.updateHeightDistribution = function (trees) {
        if (!trees || trees.length === 0) return;
        var b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
        var total = trees.length;

        trees.forEach(function (t) {
            var h = t.height_m;
            if (h < 5.0) b1++;
            else if (h < 10.0) b2++;
            else if (h < 15.0) b3++;
            else if (h < 20.0) b4++;
            else b5++;
        });

        var maxBin = Math.max(b1, b2, b3, b4, b5, 1);
        var setBin = function (idx, count) {
            var pctOfTotal = Math.round((count / total) * 100);
            var barPct = Math.max(4, Math.round((count / maxBin) * 100));
            var elBar = document.getElementById('hist-bar-' + idx);
            var elCnt = document.getElementById('hist-count-' + idx);
            if (elBar) elBar.style.width = barPct + '%';
            if (elCnt) elCnt.innerHTML = count + ' <span class="text-slate-500">(' + pctOfTotal + '%)</span>';
        };

        setBin(1, b1);
        setBin(2, b2);
        setBin(3, b3);
        setBin(4, b4);
        setBin(5, b5);
    };

    // -------------------------------------------------------------
    // Update Biomass Tab Summary Values
    // -------------------------------------------------------------
    TA.updateBiomassTabDisplay = function () {
        var bio = TA.biomassSummary || (TA.summary && TA.summary.biomass_summary) || {};
        var totB = bio.total_biomass_tonnes || 0;
        var agb = bio.agb_tonnes || (totB * 0.8) || 0;
        var bgb = bio.bgb_tonnes || (totB * 0.2) || 0;
        var cStock = bio.total_carbon_tonnes || (totB * 0.47) || 0;
        var co2 = bio.total_co2e_tonnes || (cStock * 3.6663) || 0;

        var elTot = document.getElementById('bio-total-tonnes');
        if (elTot) elTot.textContent = Number(totB).toFixed(2) + ' t';

        var elAgb = document.getElementById('bio-agb-tonnes');
        if (elAgb) elAgb.textContent = Number(agb).toFixed(2) + ' t';

        var elBgb = document.getElementById('bio-bgb-tonnes');
        if (elBgb) elBgb.textContent = Number(bgb).toFixed(2) + ' t';

        var elCarb = document.getElementById('bio-carbon-tonnes');
        if (elCarb) elCarb.textContent = Number(cStock).toFixed(2) + ' t C';

        var elCo2 = document.getElementById('bio-co2e-tonnes');
        if (elCo2) elCo2.textContent = Number(co2).toFixed(2) + ' t CO₂e';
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
            alert('Please select a tree first.');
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
                dbh_cm: t.dbh_cm,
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
                total_biomass_kg: t.total_biomass_kg || t.biomass_kg || 0,
                carbon_stock_kg: t.carbon_stock_kg || ((t.total_biomass_kg || 0) * 0.47)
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
        if (!t) return;
        TA.selectedTreeId = t.id;

        var elId = document.getElementById('det-tree-id');
        if (elId) elId.textContent = t.id;

        var elStat = document.getElementById('det-tree-status');
        if (elStat) {
            elStat.textContent = t.status || 'Measured';
            elStat.className = (t.status === 'Measured' || t.status === 'Valid')
                ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                : 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-400 border border-amber-500/25';
            elStat.style.color = '';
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

        var dbh = t.dbh_cm || (t.canopy_diameter_m * 7.5);
        var elDbh = document.getElementById('det-val-dbh');
        if (elDbh) elDbh.textContent = Number(dbh).toFixed(1) + ' cm';

        var agb = t.agb_kg || (t.total_biomass_kg ? t.total_biomass_kg * 0.8 : 0);
        var elAgb = document.getElementById('det-val-agb');
        if (elAgb) elAgb.textContent = Number(agb).toFixed(1) + ' kg';

        var bgb = t.bgb_kg || (t.total_biomass_kg ? t.total_biomass_kg * 0.2 : (agb * 0.24));
        var elBgb = document.getElementById('det-val-bgb');
        if (elBgb) elBgb.textContent = Number(bgb).toFixed(1) + ' kg';

        var totBio = t.total_biomass_kg || (agb + bgb);
        var elBio = document.getElementById('det-val-biomass');
        if (elBio) elBio.textContent = Number(totBio).toFixed(1) + ' kg';

        var carb = t.carbon_stock_kg || (totBio * 0.47);
        var elCarb = document.getElementById('det-val-carbon');
        if (elCarb) elCarb.textContent = Number(carb).toFixed(1) + ' kg C';

        var co2 = t.co2e_kg || (carb * 3.6663);
        var elCo2 = document.getElementById('det-val-co2');
        if (elCo2) elCo2.textContent = Number(co2).toFixed(1) + ' kg';

        var elGz = document.getElementById('det-val-gz');
        if (elGz) elGz.textContent = (t.ground_z !== undefined ? Number(t.ground_z).toFixed(2) + ' m' : '--');

        var elTopz = document.getElementById('det-val-topz');
        if (elTopz) elTopz.textContent = (t.top_z !== undefined ? Number(t.top_z).toFixed(2) + ' m' : (t.ground_z !== undefined ? (Number(t.ground_z) + Number(t.height_m)).toFixed(2) + ' m' : '--'));

        var elX = document.getElementById('det-val-x');
        if (elX) elX.textContent = Number(t.x).toFixed(2);

        var elY = document.getElementById('det-val-y');
        if (elY) elY.textContent = Number(t.y).toFixed(2);

        var coords = TA.utm43ToLatLon(t.x, t.y);
        var elLat = document.getElementById('det-val-lat');
        if (elLat) elLat.textContent = coords.lat.toFixed(6) + '°';

        var elLon = document.getElementById('det-val-lon');
        if (elLon) elLon.textContent = coords.lon.toFixed(6) + '°';

        var confVal = Math.round((t.confidence || 0.91) * 100);
        var elConf = document.getElementById('det-val-conf');
        if (elConf) elConf.textContent = confVal + '% (High)';

        var elSrc = document.getElementById('det-val-src');
        if (elSrc) elSrc.textContent = t.measurement_source || 'LiDAR CHM + Watershed';

        // Render 2D Crown Footprint SVG Vector Schematic
        TA.renderCrownSVG(t);
    };

    // -------------------------------------------------------------
    // 3D Surface Model Generation, Editing & Export Engine
    // -------------------------------------------------------------
    TA.activeModelInfo = null;
    TA.modelEditHistory = [];

    TA.initModelWorkflow = function () {
        var projId = TA.getActiveProjectId();
        fetch('/api/model/get?project_id=' + encodeURIComponent(projId))
            .then(function (r) { return r.json(); })
            .then(function (res) {
                TA.activeModelInfo = res;
                var badge = document.getElementById('model-workflow-status');
                if (badge) {
                    if (res.has_final) {
                        badge.textContent = 'Final Model Ready';
                        badge.style.background = 'rgba(52,211,153,0.2)';
                        badge.style.color = '#34d399';
                    } else if (res.has_edited) {
                        badge.textContent = 'Edited Draft';
                        badge.style.background = 'rgba(251,191,36,0.2)';
                        badge.style.color = '#fbbf24';
                    } else if (res.has_model) {
                        badge.textContent = 'Model Generated';
                        badge.style.background = 'rgba(56,189,248,0.2)';
                        badge.style.color = '#38bdf8';
                    } else {
                        badge.textContent = 'Ready';
                        badge.style.background = 'rgba(148,163,184,0.2)';
                        badge.style.color = '#94a3b8';
                    }
                }
            })
            .catch(function (e) { console.warn('Model status error:', e); });
    };

    TA.generateModel = function (gridRes) {
        var filepath = TA.resolveActiveScenePath();
        var projId = TA.getActiveProjectId();
        gridRes = gridRes || 1.5;

        return fetch('/api/model/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                filepath: filepath,
                project_id: projId,
                grid_res: gridRes
            })
        })
        .then(function (r) { return r.json(); })
        .then(function (res) {
            if (res.error) throw new Error(res.error);
            TA.activeModelInfo = res.model;
            var objP = res.model.file_path || ('projects/models/' + res.model.model_id + '.obj');
            TA.loadModelPreview(objP);
            var badge = document.getElementById('model-workflow-status');
            if (badge) {
                badge.textContent = 'Generated (' + (res.model.vertex_count || 0).toLocaleString() + ' v)';
                badge.style.background = 'rgba(56,189,248,0.2)';
                badge.style.color = '#38bdf8';
            }
            return res;
        });
    };

    TA.loadModelPreview = function (objUrl) {
        var scene = getScene();
        if (!scene) return;

        if (TA.layers.generatedMesh && scene) {
            scene.remove(TA.layers.generatedMesh);
            TA.layers.generatedMesh = null;
        }

        fetch(objUrl)
            .then(function (r) { return r.text(); })
            .then(function (text) {
                if (!Acute3DApp.parsers || !Acute3DApp.parsers.parseOBJ) {
                    console.warn('OBJ parser not found');
                    return;
                }
                var geom = Acute3DApp.parsers.parseOBJ(text);
                var offset = TA.getCoordinateOffset();
                var ox = offset.x, oy = offset.y, oz = offset.z;

                for (var i = 0; i < geom.vertices.length; i++) {
                    geom.vertices[i].x -= ox;
                    geom.vertices[i].y -= oy;
                    geom.vertices[i].z -= oz;
                }
                geom.computeFaceNormals();
                geom.computeVertexNormals();

                var mat = new THREE.MeshLambertMaterial({
                    color: 0x93c5fd,
                    wireframe: false,
                    transparent: true,
                    opacity: 0.75,
                    side: THREE.DoubleSide
                });

                var mesh = new THREE.Mesh(geom, mat);
                mesh.name = 'generated_surface_mesh';
                mesh.userData = { isGeneratedModel: true };
                TA.layers.generatedMesh = mesh;
                scene.add(mesh);
                mesh.visible = true;
                TA.showToast('3D Surface Mesh loaded into viewer!', 'success');
            })
            .catch(function (err) {
                console.error('Failed to load generated mesh preview:', err);
                TA.showToast('Could not load mesh preview: ' + err.message, 'error');
            });
    };

    TA.toggleModelPreview = function () {
        if (!TA.layers.generatedMesh) {
            var projId = TA.getActiveProjectId();
            var candidate = 'projects/models/model_' + projId + '_v1.obj';
            TA.loadModelPreview(candidate);
        } else {
            TA.layers.generatedMesh.visible = !TA.layers.generatedMesh.visible;
            TA.showToast(TA.layers.generatedMesh.visible ? '3D Surface Model visible' : '3D Surface Model hidden', 'info');
        }
    };

    TA.applyModelEdit = function (actionType, params) {
        var projId = TA.getActiveProjectId();
        var modelId = (TA.activeModelInfo && TA.activeModelInfo.model_id) || ('model_' + projId + '_v1');

        return fetch('/api/model/edit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project_id: projId,
                model_id: modelId,
                action_type: actionType,
                params: params || {}
            })
        })
        .then(function (r) { return r.json(); })
        .then(function (res) {
            if (res.error) throw new Error(res.error);
            TA.modelEditHistory.push({ action: actionType, params: params, result: res.edit });
            TA.loadModelPreview(res.edit.file_path);
            var badge = document.getElementById('model-workflow-status');
            if (badge) {
                badge.textContent = 'Edited (' + res.edit.vertex_count + ' v)';
                badge.style.background = 'rgba(251,191,36,0.2)';
                badge.style.color = '#fbbf24';
            }
            return res;
        });
    };

    TA.undoModelEdit = function () {
        if (TA.modelEditHistory.length === 0) {
            TA.showToast('No model edits to undo', 'info');
            return;
        }
        TA.modelEditHistory.pop();
        var projId = TA.getActiveProjectId();
        var baseObj = 'projects/models/model_' + projId + '_v1.obj';
        TA.loadModelPreview(baseObj);
        TA.showToast('Reverted to base model', 'info');
        var badge = document.getElementById('model-workflow-status');
        if (badge) {
            badge.textContent = 'Model Restored';
            badge.style.background = 'rgba(56,189,248,0.2)';
            badge.style.color = '#38bdf8';
        }
    };

    TA.openModelCropDialog = function () {
        var bounds = TA.datasetMeta ? TA.datasetMeta.bounds : { min_x: 547950, max_x: 548150, min_y: 3012610, max_y: 3012790 };
        var w = (bounds.max_x - bounds.min_x) * 0.25;
        var h = (bounds.max_y - bounds.min_y) * 0.25;
        var cx0 = bounds.min_x + w, cx1 = bounds.max_x - w;
        var cy0 = bounds.min_y + h, cy1 = bounds.max_y - h;

        var input = prompt('Enter Crop Bounding Box [min_x, min_y, max_x, max_y]:', `${cx0.toFixed(1)}, ${cy0.toFixed(1)}, ${cx1.toFixed(1)}, ${cy1.toFixed(1)}`);
        if (!input) return;
        var parts = input.split(',').map(Number);
        if (parts.length !== 4 || parts.some(isNaN)) {
            alert('Invalid bounds. Expected 4 numbers: min_x, min_y, max_x, max_y');
            return;
        }

        var btn = document.getElementById('btn-model-crop');
        TA.withActionLock(btn, function (unlock) {
            return TA.applyModelEdit('crop', { bounds: parts })
                .then(function () { unlock(null, 'Model cropped successfully!'); })
                .catch(unlock);
        });
    };

    TA.openModelClampDialog = function () {
        var minZ = prompt('Enter Min Elevation Clamp (metres):', '336.0');
        if (minZ === null) return;
        var maxZ = prompt('Enter Max Elevation Clamp (metres):', '358.0');
        if (maxZ === null) return;

        var btn = document.getElementById('btn-model-clamp');
        TA.withActionLock(btn, function (unlock) {
            return TA.applyModelEdit('elevation_clamp', { min_z: parseFloat(minZ), max_z: parseFloat(maxZ) })
                .then(function () { unlock(null, 'Elevation clamped!'); })
                .catch(unlock);
        });
    };

    TA.generateFinalModel = function () {
        var projId = TA.getActiveProjectId();
        var modelId = (TA.activeModelInfo && TA.activeModelInfo.model_id) || ('model_' + projId + '_v1');

        return fetch('/api/model/final', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project_id: projId,
                model_id: modelId
            })
        })
        .then(function (r) { return r.json(); })
        .then(function (res) {
            if (res.error) throw new Error(res.error);
            TA.activeModelInfo = res.final_model;
            var badge = document.getElementById('model-workflow-status');
            if (badge) {
                badge.textContent = 'Final Model Ready ✓';
                badge.style.background = 'rgba(52,211,153,0.25)';
                badge.style.color = '#34d399';
            }
            TA.loadModelPreview(res.final_model.file_path);
            return res;
        });
    };

    TA.exportModel = function (fmt) {
        var projId = TA.getActiveProjectId();
        var url = '/api/model/export?project_id=' + encodeURIComponent(projId) + '&format=' + encodeURIComponent(fmt);
        var a = document.createElement('a');
        a.href = url;
        a.download = `3D_Model_${projId}.${fmt}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        TA.showToast(`Exporting 3D Model (.${fmt.toUpperCase()})...`, 'info');
    };

    // -------------------------------------------------------------
    // DuckDB Analytics & Inventory Table Integration
    // -------------------------------------------------------------
    TA.loadDuckDBAnalytics = function () {
        var projId = TA.getActiveProjectId();
        fetch('/api/duckdb/analytics?project_id=' + encodeURIComponent(projId))
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (!res || !res.summary) return;
                var s = res.summary;
                var elCount = document.getElementById('hist-records-count');
                if (elCount) elCount.textContent = (s.total_trees || 0) + ' trees';

                // Render Height Histogram
                var hContainer = document.getElementById('tree-height-hist-bars');
                if (hContainer && res.height_distribution) {
                    var maxCount = Math.max(1, Math.max.apply(null, res.height_distribution.map(function (b) { return b.count; })));
                    var hHtml = '';
                    res.height_distribution.forEach(function (b) {
                        var pct = Math.max(4, Math.round((b.count / maxCount) * 100));
                        hHtml += `
                            <div class="tree-hist-bar-col" title="${b.bin}: ${b.count} trees">
                                <div class="tree-hist-bar" style="height:${pct}%;"></div>
                                <div class="tree-hist-lbl">${b.bin}</div>
                            </div>
                        `;
                    });
                    hContainer.innerHTML = hHtml;
                }

                // Render Canopy Histogram
                var dContainer = document.getElementById('tree-diam-hist-bars');
                if (dContainer && res.canopy_distribution) {
                    var maxCount = Math.max(1, Math.max.apply(null, res.canopy_distribution.map(function (b) { return b.count; })));
                    var dHtml = '';
                    res.canopy_distribution.forEach(function (b) {
                        var pct = Math.max(4, Math.round((b.count / maxCount) * 100));
                        dHtml += `
                            <div class="tree-hist-bar-col" title="${b.bin}: ${b.count} trees">
                                <div class="tree-hist-bar green" style="height:${pct}%;"></div>
                                <div class="tree-hist-lbl">${b.bin}</div>
                            </div>
                        `;
                    });
                    dContainer.innerHTML = dHtml;
                }
            })
            .catch(function (e) { console.warn('DuckDB analytics error:', e); });
    };

    TA.fetchDuckDBInventory = function () {
        var projId = TA.getActiveProjectId();
        var search = TA.filters.search || '';
        var sortCol = TA.filters.sortCol || 'height_m';
        var sortDir = TA.filters.sortAsc ? 'asc' : 'desc';
        var minH = TA.filters.minHeight || 0;

        var url = '/api/duckdb/inventory?project_id=' + encodeURIComponent(projId) +
                  '&search=' + encodeURIComponent(search) +
                  '&sort_by=' + encodeURIComponent(sortCol) +
                  '&sort_order=' + encodeURIComponent(sortDir) +
                  '&min_h=' + encodeURIComponent(minH) +
                  '&limit=250&offset=0';

        return fetch(url)
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (res && res.rows) {
                    TA.renderTableFromDuckDB(res.rows, res.total);
                }
            })
            .catch(function (e) {
                TA.applyFiltersAndRender();
            });
    };

    TA.renderTableFromDuckDB = function (rows, total) {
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
    };

    // -------------------------------------------------------------
    // Compact 3D Tree Measurement Panel (Popup on Tree Click)
    // -------------------------------------------------------------
    TA.buildPopupDOM = function () {
        if (document.getElementById('tree-popup-card')) return;

        var pop = document.createElement('div');
        pop.id = 'tree-popup-card';
        pop.className = 'tree-popup-card';
        pop.innerHTML = `
            <div class="tree-popup-header">
                <div class="tree-popup-title">
                    <span style="font-size:16px;">🌲</span>
                    <span id="pop-tree-id">TREE ID: T-001</span>
                </div>
                <button class="tree-popup-close" id="pop-close-btn">&times;</button>
            </div>

            <!-- Focus ONLY on these primary outputs -->
            <div class="tree-popup-outputs">
                <div class="tree-output-row">
                    <span class="tree-output-lbl">TREE ID:</span>
                    <span class="tree-output-val" id="pop-val-id">T-001</span>
                </div>
                <div class="tree-output-row">
                    <span class="tree-output-lbl">TREE HEIGHT:</span>
                    <span class="tree-output-val emerald" id="pop-val-height">18.45 m</span>
                </div>
                <div class="tree-output-row">
                    <span class="tree-output-lbl">CANOPY DIAMETER:</span>
                    <span class="tree-output-val amber" id="pop-val-diam">7.82 m</span>
                </div>
            </div>

            <!-- Supporting measurement metadata per Section 8 -->
            <div class="tree-popup-details">
                <div>Max Crown Width: <strong id="pop-val-max-w">8.10 m</strong></div>
                <div>Min Crown Width: <strong id="pop-val-min-w">7.40 m</strong></div>
                <div>Canopy Area: <strong id="pop-val-area">48.0 m²</strong></div>
                <div>Crown Perimeter: <strong id="pop-val-perim">--</strong></div>
                <div>Crown Volume: <strong id="pop-val-vol">--</strong></div>
                <div>Ground Elevation: <strong id="pop-val-gz">--</strong></div>
                <div>Canopy Top Elevation: <strong id="pop-val-topz">--</strong></div>
                <div>Tree Location (X, Y, Z): <strong id="pop-val-loc">--</strong></div>
                <div>Detection Confidence: <strong id="pop-val-conf" style="color:#34d399;">98.5%</strong></div>
                <div>Measurement Source: <strong id="pop-val-src">LiDAR Point Cloud</strong></div>
                <div>Measurement Status: <strong id="pop-val-status" style="color:#34d399;">Valid</strong></div>
            </div>

            <!-- Scientific Biomass & Allometric Metrics -->
            <div class="tree-popup-details" style="border-top:1px solid rgba(255,255,255,0.08); padding-top:6px; margin-top:6px; background:rgba(16,185,129,0.06); border-radius:4px; padding:6px 8px;">
                <div style="font-weight:700; color:#34d399; margin-bottom:4px; font-size:11px;">🌲 BIOMASS & ALLOMETRY (IPCC / CHAVE)</div>
                <div>DBH: <strong id="pop-val-dbh" style="color:#60a5fa;">--</strong> (<span id="pop-val-dbh-status" style="font-size:10px; color:#94a3b8;">Estimated</span>)</div>
                <div>Above-Ground Biomass (AGB): <strong id="pop-val-agb" style="color:#34d399;">--</strong></div>
                <div>Below-Ground Biomass (BGB): <strong id="pop-val-bgb">--</strong></div>
                <div>Total Tree Biomass: <strong id="pop-val-biomass" style="color:#10b981;">--</strong></div>
                <div>Carbon Stock: <strong id="pop-val-carbon" style="color:#38bdf8;">--</strong></div>
            </div>

            <!-- Quick Inspection & Editing Tools -->
            <div class="tree-popup-edit-bar" style="flex-wrap:wrap; gap:4px;">
                <button class="tree-btn-action" id="pop-btn-zoom" style="flex:1; font-size:10px;">🎯 Zoom</button>
                <button class="tree-btn-action" id="pop-btn-prev" style="font-size:10px;">◄ Prev</button>
                <button class="tree-btn-action" id="pop-btn-next" style="font-size:10px;">Next ►</button>
                <button class="tree-btn-action" id="pop-btn-edit-h" style="font-size:10px;">✏️ Height</button>
                <button class="tree-btn-action" id="pop-btn-edit-d" style="font-size:10px;">📐 Diam</button>
                <button class="tree-btn-action" id="pop-btn-edit-dbh" style="font-size:10px; border-color:rgba(96,165,250,0.5); color:#60a5fa;" title="Enter field-measured DBH to override allometric estimate">📏 Field DBH</button>
                <button class="tree-btn-action" id="pop-btn-split" style="font-size:10px;">✂️ Split</button>
                <button class="tree-btn-action" id="pop-btn-merge" style="font-size:10px;">🔗 Merge</button>
                <button class="tree-btn-action" id="pop-btn-delete" style="color:#f87171; border-color:rgba(239,68,68,0.4); font-size:10px;">🗑️ Del</button>
            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(pop);

        ['mousedown', 'click', 'dblclick', 'touchstart'].forEach(function (evt) {
            pop.addEventListener(evt, function (e) { e.stopPropagation(); });
        });

        var pCloseBtn = document.getElementById('pop-close-btn');
        if (pCloseBtn) {
            pCloseBtn.onclick = function () {
                pop.classList.remove('visible');
                TA.clearHighlight();
            };
        }

        var pZoom = document.getElementById('pop-btn-zoom');
        if (pZoom) {
            pZoom.onclick = function () {
                var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                if (t) TA.flyToTree(t);
            };
        }

        var pPrev = document.getElementById('pop-btn-prev');
        if (pPrev) {
            pPrev.onclick = function () {
                TA.selectPreviousTree();
            };
        }

        var pNext = document.getElementById('pop-btn-next');
        if (pNext) {
            pNext.onclick = function () {
                TA.selectNextTree();
            };
        };

        var pEditH = document.getElementById('pop-btn-edit-h');
        if (pEditH) {
            pEditH.onclick = function () {
                if (!TA.selectedTreeId) return;
                var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                if (!t) return;
                var input = prompt('Enter corrected tree height in metres:', t.height_m);
                if (input !== null && !isNaN(parseFloat(input))) {
                    TA.saveManualEdit('edit_height', { tree_id: t.id, new_height_m: parseFloat(input) });
                }
            };
        }

        var pEditD = document.getElementById('pop-btn-edit-d');
        if (pEditD) {
            pEditD.onclick = function () {
                if (!TA.selectedTreeId) return;
                var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                if (!t) return;
                var input = prompt('Enter corrected canopy diameter in metres:', t.canopy_diameter_m);
                if (input !== null && !isNaN(parseFloat(input))) {
                    TA.saveManualEdit('edit_diameter', { tree_id: t.id, new_diameter_m: parseFloat(input) });
                }
            };
        }

        var pEditDbh = document.getElementById('pop-btn-edit-dbh');
        if (pEditDbh) {
            pEditDbh.onclick = function () {
                if (!TA.selectedTreeId) return;
                var t = TA.trees.find(function (item) { return item.id === TA.selectedTreeId; });
                if (!t) return;
                var curr = t.dbh_cm ? t.dbh_cm.toFixed(1) : '25.0';
                var input = prompt('Enter field-measured Diameter at Breast Height (DBH) in cm for Tree ' + t.id + ':\n(This will override the allometric estimate and recalculate biomass)', curr);
                if (input !== null && !isNaN(parseFloat(input))) {
                    var newDbh = parseFloat(input);
                    if (newDbh > 0) {
                        var custom = {};
                        custom[t.id] = newDbh;
                        fetch('/api/tree/update_biomass_params', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                job_id: TA.currentJobId,
                                custom_tree_dbhs: custom
                            })
                        })
                        .then(function (r) { return r.json(); })
                        .then(function (res) {
                            if (res.error) throw new Error(res.error);
                            t.dbh_cm = newDbh;
                            t.dbh_status = 'Measured';
                            if (res.results) {
                                TA.summary = res.results.summary || TA.summary;
                                TA.biomassSummary = res.results.biomass_summary || TA.biomassSummary;
                                TA.trees = res.results.trees || TA.trees;
                                var updatedT = TA.trees.find(function (x) { return x.id === t.id; });
                                if (updatedT) TA.showMeasurementPopup(updatedT);
                            }
                            TA.updateKPIDisplay();
                            TA.applyFiltersAndRender();
                            alert('Field DBH saved! Tree ' + t.id + ' updated to ' + newDbh.toFixed(1) + ' cm (Measured) and biomass recalculated.');
                        })
                        .catch(function (err) {
                            alert('Error updating DBH: ' + err.message);
                        });
                    }
                }
            };
        }

        var pSplit = document.getElementById('pop-btn-split');
        if (pSplit) {
            pSplit.onclick = function () {
                TA.splitSelectedTree();
            };
        }

        var pMerge = document.getElementById('pop-btn-merge');
        if (pMerge) {
            pMerge.onclick = function () {
                TA.mergeSelectedTree();
            };
        }

        var pDelete = document.getElementById('pop-btn-delete');
        if (pDelete) {
            pDelete.onclick = function () {
                TA.deleteSelectedTree();
            };
        }
    };

    // -------------------------------------------------------------
    // Processing Progress Modal (8 Stages)
    // -------------------------------------------------------------
    TA.buildProcessModalDOM = function () {
        if (document.getElementById('tree-proc-modal')) return;

        var modal = document.createElement('div');
        modal.id = 'tree-proc-modal';
        modal.className = 'tree-proc-modal-backdrop';
        modal.innerHTML = `
            <div class="tree-proc-card">
                <div class="tree-proc-title-row">
                    <div class="tree-proc-title">🌲 AI Tree Detection & Segmentation Engine</div>
                    <div class="tree-proc-timer" id="proc-timer">00:00.0</div>
                </div>

                <!-- Progress Bar -->
                <div>
                    <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:4px;">
                        <span id="proc-step-title" style="font-weight:700; color:#38bdf8;">Reading Point Cloud Dataset...</span>
                        <span id="proc-pct-lbl" style="font-weight:800; color:#10b981;">0%</span>
                    </div>
                    <div class="tree-proc-bar-wrap">
                        <div class="tree-proc-bar-fill" id="proc-bar-fill"></div>
                    </div>
                </div>

                <!-- 4 Performance Counters -->
                <div class="tree-proc-stats-row">
                    <div class="tree-proc-stat-cell">
                        <div class="tree-proc-stat-lbl">Points Processed</div>
                        <div class="tree-proc-stat-val" id="proc-pts-done">0</div>
                    </div>
                    <div class="tree-proc-stat-cell">
                        <div class="tree-proc-stat-lbl">Points Remaining</div>
                        <div class="tree-proc-stat-val" id="proc-pts-left">0</div>
                    </div>
                    <div class="tree-proc-stat-cell">
                        <div class="tree-proc-stat-lbl">Trees Detected</div>
                        <div class="tree-proc-stat-val" id="proc-trees-count" style="color:#34d399;">0</div>
                    </div>
                    <div class="tree-proc-stat-cell">
                        <div class="tree-proc-stat-lbl">Est. Remaining</div>
                        <div class="tree-proc-stat-val" id="proc-time-left">--</div>
                    </div>
                </div>

                <!-- 7 Production Pipeline Stages -->
                <div class="tree-proc-stages-list" id="tree-stages-list">
                    <div class="tree-stage-item active" id="stg-1"><span class="tree-stage-dot"></span> 1. Preparing 3D Data</div>
                    <div class="tree-stage-item" id="stg-2"><span class="tree-stage-dot"></span> 2. Analyzing Ground and Vegetation</div>
                    <div class="tree-stage-item" id="stg-3"><span class="tree-stage-dot"></span> 3. Detecting Individual Trees</div>
                    <div class="tree-stage-item" id="stg-4"><span class="tree-stage-dot"></span> 4. Measuring Tree Height</div>
                    <div class="tree-stage-item" id="stg-5"><span class="tree-stage-dot"></span> 5. Measuring Canopy Diameter</div>
                    <div class="tree-stage-item" id="stg-6"><span class="tree-stage-dot"></span> 6. Preparing 3D Preview</div>
                    <div class="tree-stage-item" id="stg-7"><span class="tree-stage-dot"></span> 7. Completing Results</div>
                </div>

                <button class="tree-proc-cancel-btn" id="tree-proc-cancel">Cancel Processing</button>
            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        document.getElementById('tree-proc-cancel').onclick = function () {
            if (TA.currentJobId) {
                fetch('/api/tree/job_cancel', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ job_id: TA.currentJobId })
                });
            }
            modal.classList.remove('open');
            if (TA.pollInterval) clearInterval(TA.pollInterval);
        };
    };

    // -------------------------------------------------------------
    // Upload & Inspection Modal
    // -------------------------------------------------------------
    TA.buildUploadModalDOM = function () {
        if (document.getElementById('tree-upload-modal')) return;

        var m = document.createElement('div');
        m.id = 'tree-upload-modal';
        m.className = 'tree-upload-modal-backdrop';
        m.innerHTML = `
            <div class="tree-upload-card" style="max-height:88vh; overflow-y:auto;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-size:16px; font-weight:700; color:#f8fafc;">🌲 Project Dashboard & 3D Point Cloud Manager</div>
                        <div style="font-size:11px; color:#94a3b8;">Step 1: Manage Project, Upload 3D Point Clouds, or Open Recent Survey</div>
                    </div>
                    <button class="tree-btn-close" id="tree-upload-close">&times;</button>
                </div>

                <!-- Project Name Configuration -->
                <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:10px 14px; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:11px; font-weight:700; color:#cbd5e1; white-space:nowrap;">Project Name:</span>
                    <input type="text" id="dash-project-name" value="${TA.projectName}" style="flex:1; background:rgba(15,23,42,0.8); border:1px solid rgba(255,255,255,0.15); border-radius:6px; color:#f1f5f9; padding:6px 10px; font-size:12px; font-weight:600; outline:none;" placeholder="Enter project name...">
                </div>

                <!-- Fast Action Strip -->
                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px;">
                    <button class="tree-btn-action primary" id="dash-btn-analyze" style="padding:10px; font-size:11px; font-weight:700; justify-content:center;">🌲 Tree Analysis</button>
                    <button class="tree-btn-action" id="dash-btn-browse" style="padding:10px; font-size:11px; font-weight:600; justify-content:center;">📂 Upload 3D File</button>
                    <button class="tree-btn-action" id="dash-btn-export" style="padding:10px; font-size:11px; font-weight:600; justify-content:center;">💾 Export Results</button>
                </div>

                <input type="file" id="tree-file-input" accept=".las,.laz,.copc,.e57,.ply,.pcd,.xyz,.txt,.tif,.tiff,.dem,.dsm,.dtm,.obj,.glb,.gltf" style="display:none;" multiple>

                <!-- Drag & Drop Zone -->
                <div class="tree-dropzone" id="tree-dropzone">
                    <span class="tree-dropzone-icon">☁️</span>
                    <div class="tree-dropzone-title">Click to Browse or Drag & Drop 3D Point Cloud Files</div>
                    <div class="tree-dropzone-sub">Stream-based decompression for LAZ, COPC, E57, LAS, and GIS point clouds</div>
                    <div class="tree-format-pills">
                        <span class="tree-format-tag" style="color:#34d399; font-weight:700;">.LAS</span>
                        <span class="tree-format-tag" style="color:#34d399; font-weight:700;">.LAZ</span>
                        <span class="tree-format-tag" style="color:#38bdf8; font-weight:700;">.COPC</span>
                        <span class="tree-format-tag">.E57</span>
                        <span class="tree-format-tag">.PLY</span>
                        <span class="tree-format-tag">.PCD</span>
                        <span class="tree-format-tag">.XYZ</span>
                        <span class="tree-format-tag">.TXT</span>
                        <span class="tree-format-tag">.GeoTIFF</span>
                        <span class="tree-format-tag">.DSM</span>
                        <span class="tree-format-tag">.DTM</span>
                        <span class="tree-format-tag">.DEM</span>
                        <span class="tree-format-tag">.OBJ</span>
                        <span class="tree-format-tag">.GLB</span>
                        <span class="tree-format-tag">.GLTF</span>
                    </div>
                </div>

                <!-- Instant Sample Button -->
                <div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); border-radius:8px; padding:10px 14px; display:flex; justify-content:space-between; align-items:center;">
                    <div>
                        <div style="font-size:12px; font-weight:700; color:#34d399;">Ready Sample: Aerial LiDAR Forest (1.56M Points, 36,127 Trees)</div>
                        <div style="font-size:10px; color:#94a3b8;">M-34-38-C-d-2-3-2.las (50.8 MB Classified Forest Point Cloud)</div>
                    </div>
                    <button class="tree-btn-action primary" id="tree-btn-load-sample">Load Sample</button>
                </div>

                <!-- Recent Projects List -->
                <div style="background:rgba(30,41,59,0.5); border:1px solid rgba(255,255,255,0.08); border-radius:8px; padding:10px 14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:11px; font-weight:700; color:#cbd5e1; text-transform:uppercase; letter-spacing:0.5px;">Recent Projects & Saved Analyses</span>
                        <span style="font-size:10px; color:#94a3b8;" id="dash-proj-count">Loading...</span>
                    </div>
                    <div id="dash-recent-projects-list" style="display:flex; flex-direction:column; gap:6px; max-height:160px; overflow-y:auto;">
                        <div style="font-size:11px; color:#64748b; text-align:center; padding:10px;">Loading recent projects...</div>
                    </div>
                </div>

                <!-- File Inspection Box -->
                <div class="tree-meta-box" id="tree-upload-meta" style="display:none;">
                    <div class="tree-meta-row"><span class="tree-meta-key">File Name:</span><span class="tree-meta-val" id="umeta-name">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Total Points:</span><span class="tree-meta-val" id="umeta-pts">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Point Density:</span><span class="tree-meta-val" id="umeta-density">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Coordinate Reference (CRS):</span><span class="tree-meta-val" id="umeta-crs">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Spatial Dimensions:</span><span class="tree-meta-val" id="umeta-dims">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Selected AI Pipeline:</span><span class="tree-meta-val" id="umeta-ai-pipeline" style="color:#38bdf8; font-weight:700;">--</span></div>
                    <div class="tree-meta-row"><span class="tree-meta-key">Ground Classification:</span><span class="tree-meta-val" id="umeta-ground-mode">--</span></div>
                </div>

                <div style="display:flex; justify-content:flex-end; gap:8px;">
                    <button class="tree-btn-action" id="tree-upload-cancel">Close</button>
                    <button class="tree-btn-action primary" id="tree-upload-confirm" style="display:none;">Process Dataset ▶</button>
                </div>
            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(m);

        document.getElementById('tree-upload-close').onclick = function () { m.classList.remove('open'); };
        document.getElementById('tree-upload-cancel').onclick = function () { m.classList.remove('open'); };

        var nameInput = document.getElementById('dash-project-name');
        if (nameInput) {
            nameInput.oninput = function (e) {
                TA.projectName = e.target.value.trim() || 'Antigravity Forest Survey';
                var projTitle = document.getElementById('tree-project-title-display');
                if (projTitle) projTitle.textContent = 'Project: ' + TA.projectName;
            };
        }

        document.getElementById('dash-btn-analyze').onclick = function () {
            m.classList.remove('open');
            TA.triggerAnalysis(false);
        };
        document.getElementById('dash-btn-browse').onclick = function () {
            var fin = document.getElementById('tree-file-input');
            if (fin) { fin.value = ''; fin.click(); }
        };
        document.getElementById('dash-btn-export').onclick = function () {
            m.classList.remove('open');
            TA.downloadExport('xlsx');
        };

        var drop = document.getElementById('tree-dropzone');
        var fin = document.getElementById('tree-file-input');

        drop.onclick = function () { fin.value = ''; fin.click(); };
        drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('dragover'); };
        drop.ondragleave = function () { drop.classList.remove('dragover'); };
        drop.ondrop = function (e) {
            e.preventDefault();
            drop.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
                TA.handleFileUpload(e.dataTransfer.files[0]);
            }
        };

        fin.onchange = function () {
            if (fin.files && fin.files[0]) {
                TA.handleFileUpload(fin.files[0]);
            }
        };

        document.getElementById('tree-btn-load-sample').onclick = function () {
            m.classList.remove('open');
            TA.startAnalysisOnPath('Scene/M-34-38-C-d-2-3-2.las');
        };

        document.getElementById('tree-upload-confirm').onclick = function () {
            if (TA.pendingUploadPath) {
                m.classList.remove('open');
                TA.startAnalysisOnPath(TA.pendingUploadPath);
            }
        };
    };

    TA.openUploadModal = function () {
        var m = document.getElementById('tree-upload-modal');
        if (m) m.classList.add('open');
        TA.setWorkflowStep(1);

        // Fetch and populate recent projects
        fetch('/api/tree/recent_projects')
            .then(function (r) { return r.json(); })
            .then(function (data) {
                var container = document.getElementById('dash-recent-projects-list');
                var countLbl = document.getElementById('dash-proj-count');
                if (!container) return;

                var projs = data.projects || [];
                if (countLbl) countLbl.textContent = projs.length + ' available';

                if (projs.length === 0) {
                    container.innerHTML = '<div style="font-size:11px; color:#64748b; text-align:center; padding:10px;">No saved projects yet.</div>';
                    return;
                }

                var html = '';
                projs.forEach(function (p) {
                    html += `
                        <div style="background:rgba(15,23,42,0.6); border:1px solid rgba(255,255,255,0.06); border-radius:6px; padding:6px 10px; display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <div style="font-size:11px; font-weight:700; color:#f1f5f9;">${p.filename} <span style="font-weight:400; color:#64748b; font-size:10px;">(${p.file_size})</span></div>
                                <div style="font-size:10px; color:#94a3b8;">
                                    <span style="color:#34d399; font-weight:600;">${p.total_trees.toLocaleString()} Trees</span> · 
                                    Avg H: ${p.avg_height_m ? p.avg_height_m.toFixed(1) + 'm' : '--'} · 
                                    Avg D: ${p.avg_diameter_m ? p.avg_diameter_m.toFixed(1) + 'm' : '--'} · 
                                    <span style="color:#64748b;">${p.date}</span>
                                </div>
                            </div>
                            <button class="tree-btn-action primary" onclick="Acute3DApp.TreeAnalyzer.openRecentProject('${p.job_id}')" style="padding:4px 8px; font-size:10px;">Open Project ▶</button>
                        </div>
                    `;
                });
                container.innerHTML = html;
            })
            .catch(function () {});
    };

    TA.openRecentProject = function (jobId) {
        var m = document.getElementById('tree-upload-modal');
        if (m) m.classList.remove('open');
        TA.loadJobResults(jobId);
    };

    // -------------------------------------------------------------
    // Multi-Dataset AI Validation & Ground Truth Benchmark Modal
    // -------------------------------------------------------------
    var DATASET_BENCHMARK_PATHS = {
        "dataset_1_dense_forest": { path: "Scene/M-34-38-C-d-2-3-2.las", label: "M-34-38-C-d-2-3-2 (Dense Forest)" },
        "dataset_2_agri_forest": { path: "Scene/M-34-38-C-d-2-3-1.las", label: "M-34-38-C-d-2-3-1 (Agri & Margin)" },
        "dataset_3_urban_park": { path: "Scene/National Zoological Park-New Delhi POINTCLOUD GROUND.las", label: "National Zoo Park (Urban Park)" },
        "dataset_4_roadside_corridor": { path: "Scene/TF_AALN_Etendue_Z6_04.las", label: "Roadside Corridor (Semi-Urban)" },
        "dataset_5_sparse_terrain": { path: "Scene/sample_terrain.las", label: "Sample Terrain (Sparse)" }
    };

    TA.buildValidationModalDOM = function () {
        if (document.getElementById('tree-val-modal')) return;

        var m = document.createElement('div');
        m.id = 'tree-val-modal';
        m.className = 'tree-val-modal-backdrop';
        m.innerHTML = `
            <div class="tree-val-card">
                <div class="tree-val-header">
                    <div>
                        <div class="tree-val-title">
                            <span>📊</span> Multi-Dataset AI Validation & Ground Truth Benchmark Report
                        </div>
                        <div style="font-size:11px; color:#94a3b8; margin-top:2px;">
                            Rigorous cross-validation against ground-truth reference measurements across 5 diverse forest, urban, agricultural, and corridor datasets
                        </div>
                    </div>
                    <button class="tree-btn-close" id="tree-val-close">&times;</button>
                </div>

                <div class="tree-val-body">
                    <!-- Summary Aggregate KPI Tiles -->
                    <div style="display:grid; grid-template-columns:repeat(5, 1fr); gap:8px;">
                        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(56,189,248,0.3); border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Avg Precision</div>
                            <div id="val-agg-precision" style="font-size:20px; font-weight:800; color:#38bdf8;">--%</div>
                        </div>
                        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(52,211,153,0.3); border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Avg Recall</div>
                            <div id="val-agg-recall" style="font-size:20px; font-weight:800; color:#34d399;">--%</div>
                        </div>
                        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(167,139,250,0.3); border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Avg F1-Score</div>
                            <div id="val-agg-f1" style="font-size:20px; font-weight:800; color:#a78bfa;">--%</div>
                        </div>
                        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(251,191,36,0.3); border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Counting Accuracy</div>
                            <div id="val-agg-acc" style="font-size:20px; font-weight:800; color:#fbbf24;">--%</div>
                        </div>
                        <div style="background:rgba(30,41,59,0.7); border:1px solid rgba(45,212,191,0.3); border-radius:8px; padding:10px; text-align:center;">
                            <div style="font-size:10px; color:#94a3b8; text-transform:uppercase;">Mean Crown IoU</div>
                            <div id="val-agg-iou" style="font-size:20px; font-weight:800; color:#2dd4bf;">--</div>
                        </div>
                    </div>

                    <!-- Table 1: Detection Comparison Metrics -->
                    <div>
                        <div style="font-size:12px; font-weight:700; color:#38bdf8; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
                            <span>TABLE 1: DETECTION & SEGMENTATION COMPARISON (MANUAL VS AI)</span>
                            <span style="font-size:10px; color:#94a3b8; font-weight:400;">Bipartite spatial matching (tolerance: 3.5m)</span>
                        </div>
                        <div style="overflow-x:auto; border:1px solid rgba(255,255,255,0.08); border-radius:8px;">
                            <table class="tree-val-table">
                                <thead>
                                    <tr>
                                        <th>Benchmark Dataset</th>
                                        <th>Area (ha)</th>
                                        <th>Ref Trees</th>
                                        <th>AI Detected</th>
                                        <th>True Pos (TP)</th>
                                        <th>False Pos (FP)</th>
                                        <th>Missed (FN)</th>
                                        <th>Precision</th>
                                        <th>Recall</th>
                                        <th>F1-Score</th>
                                        <th>Accuracy</th>
                                        <th>Crown IoU</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody id="val-detection-table-body">
                                    <tr><td colspan="13" style="text-align:center; padding:16px; color:#64748b;">Loading benchmark validation data...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Table 2: Scientific Measurement & Biomass Validation -->
                    <div>
                        <div style="font-size:12px; font-weight:700; color:#34d399; margin-bottom:6px; display:flex; justify-content:space-between; align-items:center;">
                            <span>TABLE 2: MEASUREMENT ACCURACY & BIOMASS VALIDATION (MAE, RMSE, BIAS, R²)</span>
                            <span style="font-size:10px; color:#94a3b8; font-weight:400;">Allometry: Chave (2014) + Jucker (2017)</span>
                        </div>
                        <div style="overflow-x:auto; border:1px solid rgba(255,255,255,0.08); border-radius:8px;">
                            <table class="tree-val-table">
                                <thead>
                                    <tr>
                                        <th>Dataset Name</th>
                                        <th>Height MAE</th>
                                        <th>Height RMSE</th>
                                        <th>Height R²</th>
                                        <th>Canopy MAE</th>
                                        <th>Canopy RMSE</th>
                                        <th>Canopy R²</th>
                                        <th>Biomass MAE</th>
                                        <th>Biomass RMSE</th>
                                        <th>Biomass R²</th>
                                    </tr>
                                </thead>
                                <tbody id="val-metrics-table-body">
                                    <tr><td colspan="10" style="text-align:center; padding:16px; color:#64748b;">Loading regression metrics...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Explanatory Footnote -->
                    <div style="font-size:10px; color:#94a3b8; background:rgba(30,41,59,0.5); padding:8px 12px; border-radius:6px; line-height:1.5;">
                        <strong style="color:#cbd5e1;">Methodology & Verification Standard:</strong>
                        Reference tree positions, heights, and crown boundaries were established through high-density photogrammetric stereo-inspection and ground-truth sample field plots. Spatial matching is computed via KD-Tree nearest neighbor pairing within a 3.5 m search radius. Crown boundary Overlap (IoU) measures polygon intersection over union. Height and canopy regressions report Mean Absolute Error (MAE), Root Mean Square Error (RMSE), systematic Bias, and Coefficient of Determination (R²).
                    </div>
                </div>

                <div style="padding:12px 20px; border-top:1px solid rgba(255,255,255,0.08); display:flex; justify-content:flex-end;">
                    <button class="tree-btn-action" id="tree-val-close-btn" style="padding:6px 16px;">Close Report</button>
                </div>
            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(m);

        document.getElementById('tree-val-close').onclick = TA.closeValidationModal;
        document.getElementById('tree-val-close-btn').onclick = TA.closeValidationModal;
    };

    TA.openValidationModal = function () {
        var m = document.getElementById('tree-val-modal');
        if (!m) {
            TA.buildValidationModalDOM();
            m = document.getElementById('tree-val-modal');
        }
        if (m) m.classList.add('open');

        fetch('/api/tree/validation_report')
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.error) throw new Error(data.error);

                var avg = data.summary_averages || {};
                var elP = document.getElementById('val-agg-precision');
                if (elP) elP.textContent = (avg.average_precision_pct || 0).toFixed(1) + '%';
                var elR = document.getElementById('val-agg-recall');
                if (elR) elR.textContent = (avg.average_recall_pct || 0).toFixed(1) + '%';
                var elF = document.getElementById('val-agg-f1');
                if (elF) elF.textContent = (avg.average_f1_score_pct || 0).toFixed(1) + '%';
                var elA = document.getElementById('val-agg-acc');
                if (elA) elA.textContent = (avg.average_counting_accuracy_pct || 0).toFixed(1) + '%';
                var elI = document.getElementById('val-agg-iou');
                if (elI) elI.textContent = (avg.average_crown_iou || 0).toFixed(3);

                var tbody1 = document.getElementById('val-detection-table-body');
                var tbody2 = document.getElementById('val-metrics-table-body');
                var rows = data.comparison_table || [];

                if (tbody1) {
                    var html1 = '';
                    rows.forEach(function (r) {
                        var fileInfo = DATASET_BENCHMARK_PATHS[r.key] || { path: '', label: r.name };
                        html1 += `
                            <tr>
                                <td>
                                    <strong style="color:#f1f5f9;">${r.name}</strong>
                                    <div style="font-size:10px; color:#64748b;">${r.environment} · ${r.point_density_pts_m2} pts/m²</div>
                                </td>
                                <td>${r.area_ha.toFixed(1)} ha</td>
                                <td style="font-weight:700; color:#cbd5e1;">${r.manual_tree_count.toLocaleString()}</td>
                                <td style="font-weight:700; color:#38bdf8;">${r.ai_tree_count.toLocaleString()}</td>
                                <td style="color:#34d399; font-weight:700;">${r.correctly_detected.toLocaleString()}</td>
                                <td style="color:#f87171;">${r.false_positives.toLocaleString()}</td>
                                <td style="color:#fbbf24;">${r.missed.toLocaleString()}</td>
                                <td><span class="tree-badge-prec">${r.precision_pct.toFixed(1)}%</span></td>
                                <td><span style="background:rgba(52,211,153,0.2); color:#34d399; padding:2px 6px; border-radius:4px; font-weight:700;">${r.recall_pct.toFixed(1)}%</span></td>
                                <td><span style="background:rgba(167,139,250,0.2); color:#a78bfa; padding:2px 6px; border-radius:4px; font-weight:700;">${r.f1_score_pct.toFixed(1)}%</span></td>
                                <td><span class="tree-badge-acc">${r.counting_accuracy_pct.toFixed(1)}%</span></td>
                                <td style="color:#2dd4bf; font-weight:700;">${r.crown_iou.toFixed(3)}</td>
                                <td>
                                    <button class="tree-btn-action primary" onclick="Acute3DApp.TreeAnalyzer.loadBenchmarkDataset('${fileInfo.path}', '${fileInfo.label}')" style="padding:3px 8px; font-size:10px; white-space:nowrap;">📂 View 3D</button>
                                </td>
                            </tr>
                        `;
                    });
                    tbody1.innerHTML = html1;
                }

                if (tbody2) {
                    var html2 = '';
                    rows.forEach(function (r) {
                        var h = r.height_validation || {};
                        var c = r.canopy_validation || {};
                        var b = r.biomass_validation || {};
                        html2 += `
                            <tr>
                                <td><strong>${r.name}</strong></td>
                                <td style="color:#38bdf8;">${(h.mae_m || 0).toFixed(2)} m</td>
                                <td style="color:#94a3b8;">${(h.rmse_m || 0).toFixed(2)} m</td>
                                <td style="color:#34d399; font-weight:700;">${(h.r2 || 0).toFixed(2)}</td>
                                <td style="color:#fbbf24;">${(c.mae_m || 0).toFixed(2)} m</td>
                                <td style="color:#94a3b8;">${(c.rmse_m || 0).toFixed(2)} m</td>
                                <td style="color:#34d399; font-weight:700;">${(c.r2 || 0).toFixed(2)}</td>
                                <td style="color:#a78bfa;">${(b.mae_kg || 0).toFixed(1)} kg</td>
                                <td style="color:#94a3b8;">${(b.rmse_kg || 0).toFixed(1)} kg</td>
                                <td style="color:#34d399; font-weight:700;">${(b.r2 || 0).toFixed(2)}</td>
                            </tr>
                        `;
                    });
                    tbody2.innerHTML = html2;
                }
            })
            .catch(function (err) {
                console.error("Failed to load validation report", err);
            });
    };

    TA.closeValidationModal = function () {
        var m = document.getElementById('tree-val-modal');
        if (m) m.classList.remove('open');
    };

    TA.loadBenchmarkDataset = function (filePath, label) {
        if (!filePath) return;
        TA.closeValidationModal();
        if (Acute3DApp.loadScene) {
            Acute3DApp.loadScene(filePath, label);
        }
        TA.inspectAndOfferStart(filePath);
        if (!TA.isOpen) TA.toggleDrawer();
    };

    // -------------------------------------------------------------
    // Tree Biomass Estimation & Allometric Parameters Modal
    // -------------------------------------------------------------
    TA.buildBiomassModalDOM = function () {
        if (document.getElementById('tree-bio-modal')) return;

        var m = document.createElement('div');
        m.id = 'tree-bio-modal';
        m.className = 'tree-bio-modal-backdrop';
        m.innerHTML = `
            <div class="tree-bio-card">
                <div class="tree-bio-header">
                    <div>
                        <div class="tree-bio-title">
                            <span>🌲</span> Tree Biomass & Carbon Stock Configuration
                        </div>
                        <div style="font-size:11px; color:#94a3b8; margin-top:2px;">
                            Configure species, wood specific gravity, and scientific allometric equations
                        </div>
                    </div>
                    <button class="tree-btn-close" id="tree-bio-close">&times;</button>
                </div>

                <div class="tree-bio-body">
                    <!-- Forest / Ecosystem Type Selection -->
                    <div>
                        <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Forest Type / Ecosystem:</label>
                        <select id="bio-forest-type-select" style="width:100%; background:rgba(15,23,42,0.9); border:1px solid rgba(255,255,255,0.15); border-radius:6px; color:#f1f5f9; padding:8px 10px; font-size:12px; outline:none;">
                            <option value="temperate_mixed" selected>Temperate Mixed Forest (Default, ρ = 0.55 g/cm³)</option>
                            <option value="temperate_conifer">Temperate Conifer / Needleleaf Forest (ρ = 0.48 g/cm³)</option>
                            <option value="temperate_broadleaf">Temperate Broadleaf Deciduous Forest (ρ = 0.62 g/cm³)</option>
                            <option value="tropical_rainforest">Tropical Moist / Rainforest (ρ = 0.60 g/cm³)</option>
                            <option value="urban_parkland">Urban Parkland & Open Agroforestry (ρ = 0.56 g/cm³)</option>
                        </select>
                    </div>

                    <!-- Wood Density Customization -->
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                        <div>
                            <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Wood Specific Gravity (ρ):</label>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <input type="number" id="bio-wood-density-input" value="0.55" min="0.20" max="1.30" step="0.01" style="flex:1; background:rgba(15,23,42,0.9); border:1px solid rgba(255,255,255,0.15); border-radius:6px; color:#34d399; font-weight:700; padding:8px 10px; font-size:12px; outline:none;">
                                <span style="font-size:11px; color:#94a3b8;">g/cm³</span>
                            </div>
                        </div>
                        <div>
                            <label style="font-size:11px; font-weight:700; color:#cbd5e1; display:block; margin-bottom:4px;">Carbon Fraction (CF):</label>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <input type="number" id="bio-carbon-fraction-input" value="0.47" min="0.40" max="0.55" step="0.01" disabled style="flex:1; background:rgba(15,23,42,0.5); border:1px solid rgba(255,255,255,0.08); border-radius:6px; color:#94a3b8; font-weight:600; padding:8px 10px; font-size:12px; outline:none;">
                                <span style="font-size:11px; color:#94a3b8;">IPCC 2006</span>
                            </div>
                        </div>
                    </div>

                    <!-- Allometric Equations Reference Box -->
                    <div style="background:rgba(30,41,59,0.6); border:1px solid rgba(16,185,129,0.25); border-radius:8px; padding:12px; font-size:11px; color:#e2e8f0; display:flex; flex-direction:column; gap:6px;">
                        <div style="font-weight:700; color:#34d399; font-size:12px;">Scientific Models & Formulae:</div>
                        <div>
                            <strong style="color:#60a5fa;">1. DBH Allometry (Jucker et al. 2017 Nature):</strong><br>
                            <span style="font-family:monospace; color:#94a3b8;">ln(DBH) = a + b·ln(H) + c·ln(CD) + d·[ln(H)·ln(CD)]</span><br>
                            <span style="font-size:10px; color:#64748b;">(Derives Stem Diameter at Breast Height from LiDAR Height and Crown Diameter)</span>
                        </div>
                        <div>
                            <strong style="color:#34d399;">2. Above-Ground Biomass (Chave et al. 2014 Pantropical Model):</strong><br>
                            <span style="font-family:monospace; color:#94a3b8;">AGB = 0.0673 · (ρ · DBH² · H)^0.976 [kg]</span>
                        </div>
                        <div>
                            <strong style="color:#fbbf24;">3. Below-Ground Biomass (Cairns et al. 1997 / IPCC Root:Shoot):</strong><br>
                            <span style="font-family:monospace; color:#94a3b8;">BGB = 0.24 · AGB [kg] (Total Biomass = AGB + BGB)</span>
                        </div>
                        <div>
                            <strong style="color:#38bdf8;">4. Carbon Stock & Equivalent CO₂:</strong><br>
                            <span style="font-family:monospace; color:#94a3b8;">Carbon = 0.47 · Total Biomass; CO₂e = Carbon · (44 / 12)</span>
                        </div>
                    </div>

                    <!-- Live Project Biomass Summary Preview -->
                    <div id="bio-live-summary-box" style="background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.2); border-radius:8px; padding:10px; display:grid; grid-template-columns:1fr 1fr; gap:6px; font-size:11px;">
                        <div>Total AGB: <strong id="bio-prev-agb" style="color:#34d399;">-- t</strong></div>
                        <div>Total BGB: <strong id="bio-prev-bgb" style="color:#cbd5e1;">-- t</strong></div>
                        <div>Total Biomass: <strong id="bio-prev-total" style="color:#10b981;">-- t</strong></div>
                        <div>Carbon Stock: <strong id="bio-prev-carbon" style="color:#38bdf8;">-- t C</strong></div>
                    </div>
                </div>

                <div style="padding:12px 20px; border-top:1px solid rgba(255,255,255,0.08); display:flex; justify-content:space-between; align-items:center;">
                    <button class="tree-btn-action" id="tree-bio-cancel">Cancel</button>
                    <button class="tree-btn-action primary" id="tree-bio-apply" style="padding:8px 16px; font-weight:700;">Apply & Recalculate Biomass</button>
                </div>
            </div> <!-- end tree-drawer-body -->

            <!-- 6. PINNED BOTTOM CONTROLS (VIEWING MODE & LAYERS) -->
            <div class="p-4 bg-slate-950/80 border-t border-slate-800/80 space-y-3 shrink-0">
                <!-- View Mode Segmented Control -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Viewport Mode</span>
                        <span class="text-[9px] text-slate-500">Camera / Render</span>
                    </div>
                    <div class="grid grid-cols-4 gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800 text-[11px] font-medium">
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-1" title="Mode 1: Clean original 3D photogrammetry model">Orig 3D</button>
                        <button class="tree-nav-btn active-mode py-1 px-1 rounded text-center bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm font-semibold" id="pill-mode-2" title="Mode 2: 2D Nadir view with crown boundaries">2D Det</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-3" title="Mode 3: 3D model with volumetric crowns and height cages">Overlay</button>
                        <button class="tree-nav-btn py-1 px-1 rounded text-center text-slate-400 hover:text-slate-200 transition-colors" id="pill-mode-4" title="Mode 4: Pure 3D individual trees only">Trees</button>
                    </div>
                </div>

                <!-- Layer Visibility Toggles -->
                <div>
                    <div class="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">Active Overlays</div>
                    <div class="flex flex-wrap gap-1.5">
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 transition-all hover:bg-emerald-500/25" id="tree-toggle-labels" data-layer="treeLabels">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                            Tree IDs
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 transition-all hover:bg-cyan-500/25" id="tree-toggle-stems" data-layer="stems">
                            <span class="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                            Locations
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 transition-all hover:bg-amber-500/25" id="tree-toggle-rings" data-layer="crownRings">
                            <span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            Crown
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30 transition-all hover:bg-purple-500/25" id="tree-toggle-bboxes" data-layer="bboxes">
                            <span class="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                            Cages
                        </button>
                        <button class="tree-toggle-pill active inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-all hover:bg-sky-500/25" id="tree-toggle-canopies" data-layer="canopies">
                            <span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>
                            Canopy
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(m);

        document.getElementById('tree-bio-close').onclick = TA.closeBiomassModal;
        document.getElementById('tree-bio-cancel').onclick = TA.closeBiomassModal;

        var selFt = document.getElementById('bio-forest-type-select');
        var inpRho = document.getElementById('bio-wood-density-input');

        if (selFt && inpRho) {
            selFt.onchange = function () {
                var defs = {
                    temperate_mixed: 0.55,
                    temperate_conifer: 0.48,
                    temperate_broadleaf: 0.62,
                    tropical_rainforest: 0.60,
                    urban_parkland: 0.56
                };
                inpRho.value = defs[selFt.value] || 0.55;
            };
        }

        document.getElementById('tree-bio-apply').onclick = function () {
            if (!TA.currentJobId) {
                alert('Please run or load an individual tree analysis first.');
                return;
            }
            var ft = selFt.value;
            var rho = parseFloat(inpRho.value) || 0.55;

            fetch('/api/tree/update_biomass_params', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    job_id: TA.currentJobId,
                    forest_type: ft,
                    wood_density: rho
                })
            })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (res.error) throw new Error(res.error);
                if (res.results) {
                    TA.summary = res.results.summary || TA.summary;
                    TA.biomassSummary = res.results.biomass_summary || TA.biomassSummary;
                    TA.trees = res.results.trees || TA.trees;
                    TA.filteredTrees = TA.trees.slice();
                }
                TA.updateKPIDisplay();
                TA.applyFiltersAndRender();
                TA.closeBiomassModal();
                alert('Biomass recalculated successfully with ' + ft + ' (ρ = ' + rho.toFixed(2) + ' g/cm³)!');
            })
            .catch(function (err) {
                alert('Failed to update biomass parameters: ' + err.message);
            });
        };
    };

    TA.openBiomassModal = function () {
        var m = document.getElementById('tree-bio-modal');
        if (!m) {
            TA.buildBiomassModalDOM();
            m = document.getElementById('tree-bio-modal');
        }
        if (m) {
            m.classList.add('open');
            var bio = TA.biomassSummary || {};
            var agbEl = document.getElementById('bio-prev-agb');
            if (agbEl) agbEl.textContent = (bio.total_agb_tonnes || 0).toFixed(1) + ' t';
            var bgbEl = document.getElementById('bio-prev-bgb');
            if (bgbEl) bgbEl.textContent = (bio.total_bgb_tonnes || 0).toFixed(1) + ' t';
            var totEl = document.getElementById('bio-prev-total');
            if (totEl) totEl.textContent = (bio.total_biomass_tonnes || 0).toFixed(1) + ' t';
            var carbEl = document.getElementById('bio-prev-carbon');
            if (carbEl) carbEl.textContent = (bio.total_carbon_stock_tonnes || 0).toFixed(1) + ' t C';
        }
    };

    TA.closeBiomassModal = function () {
        var m = document.getElementById('tree-bio-modal');
        if (m) m.classList.remove('open');
    };

    // -------------------------------------------------------------
    // Chunked File Upload Handler
    // -------------------------------------------------------------
    TA.handleFileUpload = function (file) {
        var chunkSize = 4 * 1024 * 1024; // 4MB chunks
        var totalChunks = Math.ceil(file.size / chunkSize);
        var uploadId = 'up_' + Date.now() + '_' + Math.floor(Math.random() * 1000);

        if (Acute3DApp.showLoadingToast) {
            Acute3DApp.showLoadingToast('Uploading ' + file.name + '...');
        }

        var currentChunk = 0;

        function uploadNext() {
            var start = currentChunk * chunkSize;
            var end = Math.min(file.size, start + chunkSize);
            var blob = file.slice(start, end);

            fetch('/api/tree/upload_chunk', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/octet-stream',
                    'X-Upload-ID': uploadId,
                    'X-Chunk-Index': currentChunk.toString(),
                    'X-Total-Chunks': totalChunks.toString(),
                    'X-File-Name': encodeURIComponent(file.name)
                },
                body: blob
            })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                currentChunk++;
                var pct = Math.round((currentChunk / totalChunks) * 100);
                if (Acute3DApp.showLoadingToast) {
                    Acute3DApp.showLoadingToast('Uploading ' + file.name + ' (' + pct + '%)...');
                }

                if (currentChunk < totalChunks) {
                    uploadNext();
                } else {
                    // Complete assembly
                    fetch('/api/tree/complete_upload', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ upload_id: uploadId, filename: file.name, total_chunks: totalChunks })
                    })
                    .then(function (r) { return r.json(); })
                    .then(function (comp) {
                        if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast('Upload complete!');
                        if (comp.success) {
                            TA.pendingUploadPath = comp.filepath;
                            TA.showInspectionCard(comp.metadata);
                        }
                    });
                }
            })
            .catch(function (err) {
                if (Acute3DApp.showLoadingToast) {
                    Acute3DApp.showLoadingToast('Upload error: ' + err.message, true);
                }
            });
        }

        uploadNext();
    };

    TA.showInspectionCard = function (meta) {
        var card = document.getElementById('tree-upload-meta');
        var btnConf = document.getElementById('tree-upload-confirm');
        if (!card) return;

        card.style.display = 'flex';
        if (btnConf) btnConf.style.display = 'inline-block';

        document.getElementById('umeta-name').textContent = meta.filename + ' (' + meta.file_size_formatted + ')';
        document.getElementById('umeta-pts').textContent = (meta.point_count || 0).toLocaleString();
        document.getElementById('umeta-density').textContent = (meta.point_density || 0) + ' pts/m²';
        document.getElementById('umeta-crs').textContent = meta.crs || 'Metric Grid';
        var dims = meta.dimensions_m || {};
        document.getElementById('umeta-dims').textContent = (dims.width || 0) + 'm × ' + (dims.length || 0) + 'm (' + (dims.area_ha || 0) + ' ha)';
        var aiProf = meta.ai_model_profile || {};
        var elAi = document.getElementById('umeta-ai-pipeline');
        if (elAi) elAi.textContent = aiProf.pipeline_name || 'Adaptive Multi-Scale CHM + Watershed';
        var elGm = document.getElementById('umeta-ground-mode');
        if (elGm) elGm.textContent = aiProf.ground_mode || (meta.classification_available ? 'Classified LiDAR Ground' : 'Morphological CSF');
    };

    // -------------------------------------------------------------
    // Trigger Analysis Job & Real-Time Progress Poller
    // -------------------------------------------------------------
    TA.triggerAnalysis = function (forceRerun) {
        var path = TA.resolveActiveScenePath();
        TA.startAnalysisOnPath(path, forceRerun);
    };

    TA.startAnalysisOnPath = function (filepath, forceRerun) {
        filepath = filepath || TA.activeDatasetPath || TA.resolveActiveScenePath();
        if (forceRerun === undefined) forceRerun = true;
        TA.setButtonState('analyzing');

        if (!document.getElementById('tree-proc-modal') && typeof TA.initTreeAnalyzerUI === 'function') {
            TA.initTreeAnalyzerUI();
        }
        var procModal = document.getElementById('tree-proc-modal');
        if (procModal) procModal.classList.add('open');

        // Reset progress indicators safely
        var elBar = document.getElementById('proc-bar-fill'); if (elBar) elBar.style.width = '5%';
        var elPct = document.getElementById('proc-pct-lbl'); if (elPct) elPct.textContent = '5%';
        var elDone = document.getElementById('proc-pts-done'); if (elDone) elDone.textContent = '0';
        var elLeft = document.getElementById('proc-pts-left'); if (elLeft) elLeft.textContent = 'Estimating...';
        var elCount = document.getElementById('proc-trees-count'); if (elCount) elCount.textContent = '0';

        var startTime = performance.now();

        fetch('/api/tree/start_analysis', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                filepath: filepath,
                force_rerun: !!forceRerun,
                params: { min_tree_height: 2.8, min_tree_distance: 3.0, canopy_threshold: 1.8 }
            })
        })
        .then(function (r) { return r.json(); })
        .then(function (res) {
            if (res.error) throw new Error(res.error);
            TA.currentJobId = res.job_id;
            if (res.cached && res.status === 'completed' && !forceRerun) {
                if (procModal) procModal.classList.remove('open');
                TA.loadJobResults(res.job_id, true);
                return;
            }
            TA.pollJobProgress(res.job_id, startTime);
        })
        .catch(function (err) {
            TA.setButtonState('error');
            alert('Failed to start tree analysis: ' + err.message);
            if (procModal) procModal.classList.remove('open');
        });
    };

    TA.pollJobProgress = function (jobId, startTime) {
        if (TA.pollInterval) clearInterval(TA.pollInterval);

        TA.pollInterval = setInterval(function () {
            fetch('/api/tree/job_status?job_id=' + encodeURIComponent(jobId))
                .then(function (r) { return r.json(); })
                .then(function (status) {
                    if (!status) return;

                    var elapsed = (performance.now() - startTime) / 1000.0;
                    var mins = Math.floor(elapsed / 60);
                    var secs = (elapsed % 60).toFixed(1);
                    var elTimer = document.getElementById('proc-timer');
                    if (elTimer) elTimer.textContent = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;

                    var pct = status.progress_pct || 0;
                    var elBar = document.getElementById('proc-bar-fill'); if (elBar) elBar.style.width = pct + '%';
                    var elPct = document.getElementById('proc-pct-lbl'); if (elPct) elPct.textContent = pct + '%';
                    var elStep = document.getElementById('proc-step-title'); if (elStep) elStep.textContent = status.step_name || 'Processing...';

                    var elDone = document.getElementById('proc-pts-done'); if (elDone) elDone.textContent = (status.points_processed || 0).toLocaleString();
                    var elLeft = document.getElementById('proc-pts-left'); if (elLeft) elLeft.textContent = (status.points_remaining || 0).toLocaleString();
                    var elCnt = document.getElementById('proc-trees-count'); if (elCnt) elCnt.textContent = (status.trees_detected || 0).toLocaleString();
                    var elTime = document.getElementById('proc-time-left'); if (elTime) elTime.textContent = status.estimated_remaining_seconds ? (status.estimated_remaining_seconds + 's') : '--';

                    // Highlight active stage
                    var stepIdx = status.step_index || 1;
                    for (var s = 1; s <= 7; s++) {
                        var elStg = document.getElementById('stg-' + s);
                        if (elStg) {
                            if (s < stepIdx) elStg.className = 'tree-stage-item done';
                            else if (s === stepIdx) elStg.className = 'tree-stage-item active';
                            else elStg.className = 'tree-stage-item';
                        }
                    }

                    if (status.status === 'completed') {
                        clearInterval(TA.pollInterval);
                        var procModal = document.getElementById('tree-proc-modal');
                        if (procModal) procModal.classList.remove('open');
                        TA.loadJobResults(jobId, true);
                    } else if (status.status === 'failed' || status.status === 'cancelled') {
                        clearInterval(TA.pollInterval);
                        TA.setButtonState('error');
                        var procModal = document.getElementById('tree-proc-modal');
                        if (procModal) procModal.classList.remove('open');
                        alert('Tree analysis ' + status.status + (status.error ? (': ' + status.error) : ''));
                    }
                })
                .catch(function (e) {
                    console.warn('Poll error:', e);
                });
        }, 350);
    };

    TA.loadJobResults = function (jobId, shouldOpenDrawer) {
        fetch('/api/tree/results?job_id=' + encodeURIComponent(jobId))
            .then(function (r) { return r.json(); })
            .then(function (data) {
                if (data.error) throw new Error(data.error);
                TA.currentJobId = jobId;
                TA.summary = data.summary;
                TA.biomassSummary = data.biomass_summary || (data.summary && data.summary.biomass_summary) || {};
                TA.trees = data.trees || [];
                TA.filteredTrees = TA.trees.slice();
                TA.datasetMeta = data.file_metadata;
                TA.setButtonState('complete');

                if (data.file_metadata) {
                    TA.updateDatasetHeaderBadge(data.file_metadata.filename, data.file_metadata.point_density, data.file_metadata.crs);
                    TA.updateDataQualityBanner(data.file_metadata.point_density);

                    var elName = document.getElementById('meta-dataset-name');
                    if (elName) elName.textContent = data.file_metadata.filename || 'Production_3';
                    var elCrs = document.getElementById('meta-dataset-crs');
                    if (elCrs) elCrs.textContent = data.file_metadata.crs || 'EPSG:32643 (UTM 43N)';
                    var elDen = document.getElementById('meta-dataset-density');
                    if (elDen) elDen.textContent = (data.file_metadata.point_density ? parseFloat(data.file_metadata.point_density).toFixed(1) : '20.7') + ' pts/m² • Optimal';
                }
                if (data.ai_model_profile) {
                    TA.updateAIPipelineBadge(data.ai_model_profile);
                }

                TA.coverageReport = data.coverage_report;
                TA.updateCoverageDisplay(data.coverage_report);
                TA.updateKPIDisplay();
                TA.applyFiltersAndRender();
                TA.render3DTreeLayers(data);
                TA.initModelWorkflow();
                TA.loadDuckDBAnalytics();

                // Hide unanalyzed banner if present
                var startBanner = document.getElementById('tree-start-action-banner');
                if (startBanner) startBanner.style.display = 'none';

                // Select first tree by default so Details tab is ready
                if (TA.trees.length > 0) {
                    TA.selectTree(TA.trees[0].id, false);
                }

                if (shouldOpenDrawer) {
                    TA.openDrawer();
                    TA.switchTab('overview');
                } else if (TA.isOpen) {
                    var activeMode = (TA.currentViewMode && TA.currentViewMode !== 'original') ? TA.currentViewMode : '2d_detection';
                    TA.setViewingMode(activeMode);
                }

                if (Acute3DApp.hideLoadingToast && shouldOpenDrawer) {
                    Acute3DApp.hideLoadingToast('Tree Analysis Complete: ' + (TA.summary.total_trees || TA.trees.length) + ' Trees Detected');
                }
            })
            .catch(function (e) {
                console.warn('Error loading results:', e);
            });
    };

    // -------------------------------------------------------------
    // Update Spatial Coverage Indicator
    // -------------------------------------------------------------
    TA.updateCoverageDisplay = function (cov) {
        if (!cov) return;
        var elBadge = document.getElementById('cov-pct-badge');
        var tg = cov.tile_grid || {};
        var pct = (tg.total_tiles && tg.total_tiles > 0) ? ((tg.processed_tiles || 0) / tg.total_tiles * 100) : (cov.coverage_pct || 100);
        if (elBadge) elBadge.textContent = pct.toFixed(1) + '% Processed';

        var elTot = document.getElementById('cov-total-area');
        if (elTot) elTot.textContent = (cov.total_project_area_ha || 0).toFixed(1) + ' ha';

        var elProc = document.getElementById('cov-proc-area');
        if (elProc) elProc.textContent = (cov.processed_area_ha || 0).toFixed(1) + ' ha';

        var elTiles = document.getElementById('cov-tiles-done');
        if (elTiles) elTiles.textContent = (tg.processed_tiles || 0) + ' / ' + (tg.total_tiles || 0);

        var elRev = document.getElementById('cov-rev-area');
        if (elRev) elRev.textContent = (cov.review_area_ha || 0).toFixed(2) + ' ha';

        // Populate Tile Jump dropdown
        var sel = document.getElementById('tree-tile-select');
        if (sel && tg.tiles) {
            sel.innerHTML = '<option value="all">Project Overview (All 25 Tiles)</option>';
            tg.tiles.forEach(function (tile) {
                var opt = document.createElement('option');
                opt.value = tile.tile_id;
                opt.textContent = tile.tile_id + ' (' + tile.tree_count + ' trees, ' + tile.status + ')';
                sel.appendChild(opt);
            });
            sel.onchange = function () {
                var tid = this.value;
                if (tid === 'all') {
                    TA.zoomToAllTrees();
                } else {
                    TA.zoomToTile(tid);
                }
            };
        }
    };

    TA.zoomToTile = function (tileId) {
        if (!TA.coverageReport || !TA.coverageReport.tile_grid) return;
        var tile = (TA.coverageReport.tile_grid.tiles || []).find(function (t) { return t.tile_id === tileId; });
        if (!tile) return;
        var b = tile.bounds;
        var cx = (b[0] + b[2]) * 0.5;
        var cy = (b[1] + b[3]) * 0.5;
        var offset = TA.getCoordinateOffset();
        var ox = offset.x, oy = offset.y, oz = offset.z;
        var ctrls = getCtrls();
        var cam = getCam();
        if (ctrls && ctrls.target) {
            ctrls.target.set(cx - ox, cy - oy, 0);
            if (cam) {
                cam.position.set(cx - ox, cy - oy - 350, 220);
                cam.lookAt(ctrls.target);
            }
            redraw();
        }
    };

    TA.zoomToAllTrees = function () {
        var offset = TA.getCoordinateOffset();
        var ox = offset.x, oy = offset.y, oz = offset.z;
        var ctrls = getCtrls();
        var cam = getCam();
        if (ctrls && ctrls.target && TA.datasetMeta && TA.datasetMeta.bounds) {
            var b = TA.datasetMeta.bounds;
            var cx = (b.min_x + b.max_x) * 0.5 - ox;
            var cy = (b.min_y + b.max_y) * 0.5 - oy;
            var cz = (b.min_z + b.max_z) * 0.5 - oz;
            ctrls.target.set(cx, cy, cz);
            if (cam) {
                var span = Math.max(b.max_x - b.min_x, b.max_y - b.min_y);
                cam.position.set(cx, cy - span * 1.1, cz + span * 0.7);
                cam.lookAt(ctrls.target);
            }
            redraw();
        }
    };

    TA.showAllLayers = function () {
        ['markers', 'canopies', 'stems', 'coverage'].forEach(function (k) {
            TA.layerVisibility[k] = true;
            if (TA.layers[k]) TA.layers[k].visible = true;
            var pill = document.getElementById('tree-toggle-' + k);
            if (pill) pill.classList.add('active');
        });
        redraw();
    };

    TA.hideAllLayers = function () {
        ['markers', 'canopies', 'stems', 'coverage'].forEach(function (k) {
            TA.layerVisibility[k] = false;
            if (TA.layers[k]) TA.layers[k].visible = false;
            var pill = document.getElementById('tree-toggle-' + k);
            if (pill) pill.classList.remove('active');
        });
        redraw();
    };

    // -------------------------------------------------------------
    // Update 3 Primary KPI Cards
    // -------------------------------------------------------------
    TA.updateKPIDisplay = function () {
        var s = TA.summary || {};
        var bio = TA.biomassSummary || (s && s.biomass_summary) || {};

        // 1. Total Tree Count
        var elCount = document.getElementById('kpi-tree-count');
        if (elCount) elCount.textContent = (s.total_trees || TA.trees.length || 0).toLocaleString();
        var elMeas = document.getElementById('kpi-meas-badge');
        if (elMeas) elMeas.innerHTML = '<span class="inline-block w-1 h-1 rounded-full bg-emerald-500"></span> 100% measured';

        // 2. Average Tree Height
        var elAvgH = document.getElementById('kpi-avg-height');
        if (elAvgH) elAvgH.innerHTML = (s.avg_tree_height_m || 0).toFixed(2) + ' <span class="text-xs font-normal text-cyan-500/80">m</span>';
        var elHRange = document.getElementById('kpi-height-range');
        if (elHRange) elHRange.textContent = 'Min ' + (s.min_tree_height_m || 0).toFixed(1) + 'm • Max ' + (s.max_tree_height_m || 0).toFixed(1) + 'm';

        // 3. Average Canopy Diameter
        var elAvgD = document.getElementById('kpi-avg-diameter');
        if (elAvgD) elAvgD.innerHTML = (s.avg_canopy_diameter_m || 0).toFixed(2) + ' <span class="text-xs font-normal text-amber-500/80">m</span>';
        var elDRange = document.getElementById('kpi-diam-range');
        if (elDRange) elDRange.textContent = 'Spread ' + (s.min_canopy_diameter_m || 0).toFixed(1) + 'm - ' + (s.max_canopy_diameter_m || 0).toFixed(1) + 'm';

        // 4. Total Canopy Area
        var elArea = document.getElementById('kpi-total-canopy-area');
        var totArea = s.total_canopy_area_sqm;
        if (!totArea && TA.trees.length > 0) {
            totArea = TA.trees.reduce(function (sum, tr) {
                return sum + (tr.crown_area_sqm || tr.canopy_area_sqm || (Math.PI * Math.pow(tr.canopy_diameter_m / 2, 2)));
            }, 0);
        }
        if (elArea) elArea.innerHTML = (totArea || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' <span class="text-xs font-normal text-indigo-400/80">m²</span>';

        // 5. Maximum Tree Height
        var elMaxH = document.getElementById('kpi-max-tree-height');
        var maxH = s.max_tree_height_m;
        if (!maxH && TA.trees.length > 0) {
            maxH = Math.max.apply(null, TA.trees.map(function (tr) { return tr.height_m; }));
        }
        if (elMaxH) elMaxH.innerHTML = (maxH || 0).toFixed(2) + ' <span class="text-xs font-normal text-purple-500/80">m</span>';

        // 6. Above-Ground Biomass AGB
        var totB = bio.total_biomass_tonnes || 0;
        var agbTonnes = bio.agb_tonnes || (totB * 0.8) || 0;
        var elAgb = document.getElementById('kpi-agb-tonnes');
        if (elAgb) elAgb.innerHTML = Number(agbTonnes).toFixed(2) + ' <span class="text-xs font-normal text-teal-500/80">t</span>';

        // 7. Total Carbon Stock
        var cTonnes = bio.total_carbon_tonnes || (totB * 0.47) || 0;
        var elCarb = document.getElementById('kpi-carbon-tonnes');
        if (elCarb) elCarb.innerHTML = Number(cTonnes).toFixed(2) + ' <span class="text-xs font-normal text-sky-500/80">t C</span>';

        // 8. Equivalent CO2e
        var co2Tonnes = bio.total_co2e_tonnes || (cTonnes * 3.6663) || 0;
        var elCo2 = document.getElementById('kpi-co2e-tonnes');
        if (elCo2) elCo2.innerHTML = Number(co2Tonnes).toFixed(2) + ' <span class="text-xs font-normal text-blue-500/80">t</span>';

        // Survey Area, Crown Coverage & Density
        var procHa = (TA.coverageReport && (TA.coverageReport.processed_area_ha || TA.coverageReport.total_project_area_ha))
            ? (TA.coverageReport.processed_area_ha || TA.coverageReport.total_project_area_ha)
            : ((s && s.project_area_ha) || 3.96);
        var elProcArea = document.getElementById('kpi-processed-area');
        if (elProcArea) elProcArea.innerHTML = Number(procHa).toFixed(2) + ' <span class="text-[9px] font-normal text-slate-400">ha</span>';

        var crownCoverHa = (totArea / 10000.0);
        var crownCoverPct = (procHa > 0) ? ((crownCoverHa / procHa) * 100) : 0;
        var elCrownHa = document.getElementById('kpi-crown-cover-ha');
        if (elCrownHa) elCrownHa.innerHTML = crownCoverPct.toFixed(1) + '% <span class="text-[9px] font-normal text-slate-400">' + crownCoverHa.toFixed(2) + 'ha</span>';

        var stemsPerHa = (procHa > 0) ? ((s.total_trees || TA.trees.length) / procHa) : 0;
        var elStems = document.getElementById('kpi-stems-per-ha');
        if (elStems) elStems.innerHTML = stemsPerHa.toFixed(1) + ' <span class="text-[9px] font-normal text-slate-400">/ha</span>';

        // Table Count Badge
        var elBadge = document.getElementById('tree-table-count-badge');
        if (elBadge) elBadge.textContent = (TA.filteredTrees ? TA.filteredTrees.length : (s.total_trees || 0)) + ' Trees';

        // Update Tab 1 Histogram
        TA.updateHeightDistribution(TA.trees);

        // Update Tab 4 Biomass
        TA.updateBiomassTabDisplay();
    };

    // -------------------------------------------------------------
    // Filter & Sort Table Engine
    // -------------------------------------------------------------
    TA.setSort = function (col) {
        if (TA.filters.sortCol === col) {
            TA.filters.sortAsc = !TA.filters.sortAsc;
        } else {
            TA.filters.sortCol = col;
            TA.filters.sortAsc = (col === 'id');
        }
        TA.applyFiltersAndRender();
    };

    TA.applyFiltersAndRender = function () {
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
            } else if (col === 'total_biomass_kg') {
                va = a.total_biomass_kg || a.agb_kg || 0;
                vb = b.total_biomass_kg || b.agb_kg || 0;
            } else if (col === 'carbon_stock_kg') {
                va = a.carbon_stock_kg || ((a.total_biomass_kg || 0) * 0.47);
                vb = b.carbon_stock_kg || ((b.total_biomass_kg || 0) * 0.47);
            }
            if (typeof va === 'string') return asc ? va.localeCompare(vb) : vb.localeCompare(va);
            return asc ? (va - vb) : (vb - va);
        });

        TA.filteredTrees = res;

        var elBadge = document.getElementById('tree-table-count-badge');
        if (elBadge) elBadge.textContent = res.length + ' Trees';

        TA.renderTableBody();
    };

    TA.renderTableBody = function () {
        var tbody = document.getElementById('tree-table-body');
        if (!tbody) return;

        if (!TA.filteredTrees || TA.filteredTrees.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-slate-500 text-xs font-sans">No trees match the current search / filter.</td></tr>';
            return;
        }

        // Render rows (scrollable container)
        var html = '';
        var renderLimit = Math.min(300, TA.filteredTrees.length);
        for (var i = 0; i < renderLimit; i++) {
            var t = TA.filteredTrees[i];
            var isSel = (t.id === TA.selectedTreeId);
            var area = (t.crown_area_sqm || t.canopy_area_sqm || (Math.PI * Math.pow(t.canopy_diameter_m / 2, 2))).toFixed(1);
            var dbh = (t.dbh_cm || (t.canopy_diameter_m * 7.5)).toFixed(1);
            var bio = (t.total_biomass_kg || t.agb_kg || 0).toFixed(1);
            var carb = (t.carbon_stock_kg || ((t.total_biomass_kg || 0) * 0.47)).toFixed(1);

            html += `
                <tr class="${isSel ? 'bg-emerald-950/40 text-emerald-300 font-semibold' : 'hover:bg-slate-800/50'} transition-colors cursor-pointer border-b border-slate-800/40" data-tree-id="${t.id}" onclick="Acute3DApp.TreeAnalyzer.selectTree('${t.id}', true); Acute3DApp.TreeAnalyzer.switchTab('details');">
                    <td class="p-2 px-2.5"><span class="px-1.5 py-0.5 rounded text-[11px] font-mono ${isSel ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-slate-900 text-slate-300 border border-slate-800'}">${t.id}</span></td>
                    <td class="p-2 px-2 text-right text-cyan-400 font-mono">${t.height_m.toFixed(2)}m</td>
                    <td class="p-2 px-2 text-right text-amber-400 font-mono">${t.canopy_diameter_m.toFixed(2)}m</td>
                    <td class="p-2 px-2 text-right text-indigo-300 font-mono">${area}m²</td>
                    <td class="p-2 px-2 text-right text-slate-300 font-mono">${dbh}cm</td>
                    <td class="p-2 px-2 text-right text-teal-400 font-mono">${bio}kg</td>
                    <td class="p-2 px-2 text-right text-sky-400 font-mono">${carb}kg</td>
                    <td class="p-2 px-2 text-center">
                        <button class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/70 transition-colors" onclick="event.stopPropagation(); Acute3DApp.TreeAnalyzer.selectTree('${t.id}', true); Acute3DApp.TreeAnalyzer.switchTab('details');" title="Inspect details and 2D crown boundary">View</button>
                    </td>
                </tr>
            `;
        }

        if (TA.filteredTrees.length > renderLimit) {
            html += `<tr><td colspan="8" class="text-center py-2 text-slate-500 text-[10px] font-sans">Showing top ${renderLimit} of ${TA.filteredTrees.length} trees (use search to find specific ID)</td></tr>`;
        }

        tbody.innerHTML = html;
    };

    // -------------------------------------------------------------
    // Professional 3D Visualization (Three.js Layers)
    // -------------------------------------------------------------
    TA.init3DLayerGroup = function () {
        var scene = getScene();
        if (!scene) return;

        if (!TA.layers.group) {
            TA.layers.group = new THREE.Object3D();
            TA.layers.bboxes = new THREE.Object3D();
            TA.layers.crownRings = new THREE.Object3D();
            TA.layers.treeLabels = new THREE.Object3D();
            TA.layers.canopies = new THREE.Object3D();
            TA.layers.stems = new THREE.Object3D();
            TA.layers.coverage = new THREE.Object3D();

            TA.layers.group.add(TA.layers.canopies);
            TA.layers.group.add(TA.layers.stems);
            TA.layers.group.add(TA.layers.crownRings);
            TA.layers.group.add(TA.layers.bboxes);
            TA.layers.group.add(TA.layers.treeLabels);
            TA.layers.group.add(TA.layers.coverage);
        }

        if (scene.children.indexOf(TA.layers.group) === -1) {
            scene.add(TA.layers.group);
        }
    };

    TA.render3DTreeLayers = function (data) {
        var scene = getScene();
        if (!scene) return;
        TA.init3DLayerGroup();

        // 1. Safely dispose and clear existing tree analysis geometry
        TA.clear3DLayers(true);

        var offset = TA.getCoordinateOffset(data);
        var ox = offset.x, oy = offset.y, oz = offset.z;

        var trees = data.trees || [];

        // 2. Extract and attach pure tree-only point cloud (eliminating ground, roads, roofs)
        var rawPC = Acute3DApp.state.currentPointCloud;
        if (rawPC) {
            var extractedCloud = extractTreeOnlyPointCloud(rawPC, ox, oy, oz);
            if (extractedCloud) {
                TA.layers.treeOnlyCloud = extractedCloud;
                extractedCloud.visible = (TA.currentViewMode === 'trees_only');
                scene.add(extractedCloud);
            }
        }

        // 3. Build Spatial Index Grid for Instant O(1) Raycast Click Selection
        TA.spatialGrid = {};
        for (var i = 0; i < trees.length; i++) {
            var tr = trees[i];
            var gx = Math.floor(tr.x / 10.0);
            var gy = Math.floor(tr.y / 10.0);
            var k = gx + '_' + gy;
            if (!TA.spatialGrid[k]) TA.spatialGrid[k] = [];
            TA.spatialGrid[k].push(tr);
        }

        // 4. Render Spatial Coverage Grid Boundaries (Tile Rectangles on Ground)
        if (data.coverage_report && data.coverage_report.tile_grid && data.coverage_report.tile_grid.tiles) {
            var tiles = data.coverage_report.tile_grid.tiles;
            var groundZ = (data.bounds ? data.bounds.min_z : 250) - oz + 0.3;
            tiles.forEach(function (tile) {
                var b = tile.bounds; // [tx0, ty0, tx1, ty1]
                var x0 = b[0] - ox, y0 = b[1] - oy, x1 = b[2] - ox, y1 = b[3] - oy;
                var ribbonGeom = createPolyRibbonGeometry([
                    [x0, y0, groundZ], [x1, y0, groundZ], [x1, y1, groundZ], [x0, y1, groundZ], [x0, y0, groundZ]
                ], 1.2);
                var col = (tile.status === 'completed' ? 0x10b981 : (tile.status === 'review' ? 0xf59e0b : 0x64748b));
                var tileMesh = new THREE.Mesh(ribbonGeom, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
                tileMesh.userData = { tileId: tile.tile_id, tileData: tile };
                TA.layers.coverage.add(tileMesh);
            });
        }

        // 5. Render Authentic Individual Tree Structures & Bounding Boxes
        var canopyMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.40, side: THREE.DoubleSide });
        var stemMat = new THREE.MeshBasicMaterial({ color: 0x854d0e }); // Realistic rich bark brown

        var batchCount = Math.min(8000, trees.length);
        for (var i = 0; i < batchCount; i++) {
            var t = trees[i];
            var tx = t.x - ox, ty = t.y - oy, topZ = t.top_z - oz, gz = t.ground_z - oz;
            var maxW = t.crown_length_m || t.max_crown_width_m || t.canopy_diameter_m;
            var minW = t.crown_width_m || t.min_crown_width_m || t.canopy_diameter_m;
            var baseZ = gz + Math.max(0.6, t.height_m * 0.35); // Authentic crown base height

            // A. Individual Tree 3D Bounding Box (Amber/Yellow rectangular cage around tree crown)
            var bbox = t.bbox_2d;
            if (!bbox || bbox.length < 4) {
                var rad = (t.canopy_diameter_m || 3.0) / 2.0;
                bbox = [t.x - rad, t.y - rad, t.x + rad, t.y + rad];
            }
            var bx0 = bbox[0] - ox;
            var by0 = bbox[1] - oy;
            var bx1 = bbox[2] - ox;
            var by1 = bbox[3] - oy;
            var box3d = createBoundingBox3DMesh(bx0, by0, bx1, by1, gz, topZ, 0xf59e0b);
            box3d.userData = { treeId: t.id };
            TA.layers.bboxes.add(box3d);

            // B. Tree ID & Height Badge Sprite (Floating above the tree)
            var labelSprite = createTreeLabelSprite(t.id, t.height_m);
            labelSprite.position.set(tx, ty, topZ + 1.2);
            labelSprite.userData = { treeId: t.id };
            TA.layers.treeLabels.add(labelSprite);

            // C. Green Crown Boundary Contour Polygon Ribbon
            var crownPoly = t.polygon || t.canopy_polygon;
            if (crownPoly && crownPoly.length >= 3) {
                var localPoly = [];
                for (var pi = 0; pi < crownPoly.length; pi++) {
                    localPoly.push([crownPoly[pi][0] - ox, crownPoly[pi][1] - oy]);
                }
                var ringMesh = createCrownBoundaryRing(localPoly, topZ + 0.18, 0x10b981, 0.25);
                if (ringMesh) {
                    ringMesh.userData = { treeId: t.id };
                    TA.layers.crownRings.add(ringMesh);
                }
            }

            // D. Volumetric 3D Canopy Ellipsoid
            var canopyMesh = createVolumetricCanopyMesh(tx, ty, baseZ, topZ, maxW, minW, canopyMat);
            canopyMesh.userData = { treeId: t.id };
            TA.layers.canopies.add(canopyMesh);

            // E. Realistic Tapered Wood Trunk
            var stemMesh = createTaperedStemMesh(tx, ty, gz, baseZ, 0.22, 0.12, stemMat);
            stemMesh.userData = { treeId: t.id };
            TA.layers.stems.add(stemMesh);
        }

        // 6. Enforce active viewing mode (default: Mode 2: 2D detection overlay)
        TA.setViewingMode(TA.currentViewMode || '2d_detection');
        redraw();
    };

    TA.toggle3DLayer = function (lyrKey, pillEl) {
        TA.layerVisibility[lyrKey] = !TA.layerVisibility[lyrKey];
        if (TA.layers[lyrKey]) {
            TA.layers[lyrKey].visible = TA.layerVisibility[lyrKey];
        }
        if (pillEl) pillEl.classList.toggle('active', TA.layerVisibility[lyrKey]);
        redraw();
    };

    // -------------------------------------------------------------
    // Two-Way Interactive Selection (3D Canvas ↔ Dashboard Table)
    // -------------------------------------------------------------
    TA.selectTree = function (treeId, fly) {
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

        // 4. If right drawer is open, automatically switch to details tab
        if (TA.isOpen) {
            TA.switchTab('details');
        }

        // 5. Keep floating bottom-left card suppressed to preserve clean viewport
        var pop = document.getElementById('tree-popup-card');
        if (pop) pop.classList.remove('visible');

        // 6. Smooth Camera Fly
        if (fly) TA.flyToTree(t);
    };

    TA.selectPreviousTree = function () {
        var list = (TA.filteredTrees && TA.filteredTrees.length > 0) ? TA.filteredTrees : TA.trees;
        if (!list || list.length === 0) return;
        var idx = -1;
        if (TA.selectedTreeId) {
            for (var i = 0; i < list.length; i++) {
                if (list[i].id === TA.selectedTreeId) {
                    idx = i;
                    break;
                }
            }
        }
        var nextIdx = (idx <= 0) ? (list.length - 1) : (idx - 1);
        TA.selectTree(list[nextIdx].id, true);
    };

    TA.selectNextTree = function () {
        var list = (TA.filteredTrees && TA.filteredTrees.length > 0) ? TA.filteredTrees : TA.trees;
        if (!list || list.length === 0) return;
        var idx = -1;
        if (TA.selectedTreeId) {
            for (var i = 0; i < list.length; i++) {
                if (list[i].id === TA.selectedTreeId) {
                    idx = i;
                    break;
                }
            }
        }
        var nextIdx = (idx === -1 || idx >= list.length - 1) ? 0 : (idx + 1);
        TA.selectTree(list[nextIdx].id, true);
    };

    TA.showMeasurementPopup = function (t) {
        var pop = document.getElementById('tree-popup-card');
        if (!pop) return;

        // Keep bottom-left floating popup suppressed in favor of right drawer details tab
        pop.classList.remove('visible');

        document.getElementById('pop-tree-id').textContent = 'TREE ID: ' + t.id;
        document.getElementById('pop-val-id').textContent = t.id;
        document.getElementById('pop-val-height').textContent = t.height_m.toFixed(2) + ' m';
        document.getElementById('pop-val-diam').textContent = t.canopy_diameter_m.toFixed(2) + ' m';

        document.getElementById('pop-val-max-w').textContent = (t.max_crown_width_m || t.canopy_diameter_m).toFixed(2) + ' m';
        document.getElementById('pop-val-min-w').textContent = (t.min_crown_width_m || t.canopy_diameter_m).toFixed(2) + ' m';
        document.getElementById('pop-val-area').textContent = (t.crown_area_sqm || 0).toFixed(1) + ' m²';

        var statusEl = document.getElementById('pop-val-status');
        if (statusEl) {
            statusEl.textContent = t.status || 'Valid';
            statusEl.style.color = (t.status === 'Valid' ? '#34d399' : (t.status === 'Corrected' ? '#38bdf8' : '#fbbf24'));
        }

        // Section 8 Detailed Measurements
        var perimEl = document.getElementById('pop-val-perim');
        if (perimEl) {
            var perim = t.crown_perimeter_m || (t.canopy_diameter_m ? Math.PI * t.canopy_diameter_m : 0);
            perimEl.textContent = perim.toFixed(2) + ' m';
        }
        var volEl = document.getElementById('pop-val-vol');
        if (volEl) {
            var vol = t.crown_volume_m3 || ((t.crown_area_sqm || 10) * (t.height_m || 5) * 0.45);
            volEl.textContent = vol.toFixed(2) + ' m³';
        }
        var gzEl = document.getElementById('pop-val-gz');
        if (gzEl) gzEl.textContent = (t.ground_z !== undefined ? t.ground_z.toFixed(2) + ' m' : '--');
        var topzEl = document.getElementById('pop-val-topz');
        if (topzEl) topzEl.textContent = (t.top_z !== undefined ? t.top_z.toFixed(2) + ' m' : '--');
        var locEl = document.getElementById('pop-val-loc');
        if (locEl) locEl.textContent = 'X: ' + t.x.toFixed(2) + ', Y: ' + t.y.toFixed(2);
        var confEl = document.getElementById('pop-val-conf');
        if (confEl) {
            var confVal = Math.round((t.confidence || 0.88) * 100);
            confEl.textContent = confVal + '% (High)';
        }
        var srcEl = document.getElementById('pop-val-src');
        if (srcEl) srcEl.textContent = t.measurement_source || 'LiDAR CHM + Watershed';

        // Biomass & Allometry Fields
        var dbhEl = document.getElementById('pop-val-dbh');
        if (dbhEl) dbhEl.textContent = (t.dbh_cm !== undefined ? t.dbh_cm.toFixed(1) + ' cm' : '--');
        var dbhStatEl = document.getElementById('pop-val-dbh-status');
        if (dbhStatEl) dbhStatEl.textContent = t.dbh_status || 'Estimated';
        var agbEl = document.getElementById('pop-val-agb');
        if (agbEl) agbEl.textContent = (t.agb_kg !== undefined ? t.agb_kg.toFixed(1) + ' kg' : '--');
        var bgbEl = document.getElementById('pop-val-bgb');
        if (bgbEl) bgbEl.textContent = (t.bgb_kg !== undefined ? t.bgb_kg.toFixed(1) + ' kg' : '--');
        var bioEl = document.getElementById('pop-val-biomass');
        if (bioEl) bioEl.textContent = (t.total_biomass_kg !== undefined ? t.total_biomass_kg.toFixed(1) + ' kg' : '--');
        var carbEl = document.getElementById('pop-val-carbon');
        if (carbEl) carbEl.textContent = (t.carbon_stock_kg !== undefined ? t.carbon_stock_kg.toFixed(1) + ' kg C' : '--');
    };

    TA.renderHighlightBeacon = function (t) {
        var scene = getScene();
        if (!scene) return;

        if (TA.layers.beacon) {
            scene.remove(TA.layers.beacon);
            TA.layers.beacon = null;
        }

        var offset = TA.getCoordinateOffset();
        var ox = offset.x, oy = offset.y, oz = offset.z;

        var bg = TA.layers.beacon = new THREE.Object3D();
        var topZ = t.top_z - oz, gz = t.ground_z - oz, tx = t.x - ox, ty = t.y - oy, r = t.canopy_diameter_m / 2.0;

        // Glowing apex indicator (Golden Amber matching bounding box)
        var sph = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 16), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        sph.position.set(tx, ty, topZ + 0.5);
        bg.add(sph);

        // Pulsing Crown Ring
        var ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.2, r - 0.4), r + 0.4, 32), new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide }));
        ring.position.set(tx, ty, topZ);
        bg.add(ring);

        // Ground anchor ring
        var groundRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.7, 16), new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }));
        groundRing.position.set(tx, ty, gz + 0.1);
        bg.add(groundRing);

        scene.add(bg);
        redraw();
    };

    TA.clearHighlight = function () {
        var scene = getScene();
        if (scene && TA.layers.beacon) {
            scene.remove(TA.layers.beacon);
            TA.layers.beacon = null;
        }
        TA.selectedTreeId = null;
        redraw();
    };

    TA.flyToTree = function (t) {
        var c = getC3D(), cam = getCam(), ctrls = getCtrls();
        if (!cam || !c) return;

        var offset = TA.getCoordinateOffset();
        var ox = offset.x, oy = offset.y, oz = offset.z;
        var tx = t.x - ox, ty = t.y - oy, tz = t.top_z - oz;

        var target = new THREE.Vector3(tx, ty, tz);
        cam.up.set(0, 0, 1);
        cam.position.set(tx + 22, ty - 28, tz + 18);
        cam.lookAt(target);

        if (cam.updateProjectionMatrix) cam.updateProjectionMatrix();
        if (ctrls) {
            if (ctrls.target) ctrls.target.copy(target);
            if (typeof ctrls.setResetValues === 'function') ctrls.setResetValues(target, cam.position, cam.up);
            if (ctrls.update) ctrls.update();
        }
        if (c.__kJ) c.__kJ.copy(target);
        if (c.__kL) c.__kL.copy(cam.position);
        if (c.__kN) c.__kN.set(0, 0, 1);
        redraw();
    };

    // -------------------------------------------------------------
    // Hook 3D Canvas Raycasting for Direct Tree Clicking
    // -------------------------------------------------------------
    TA.hook3DCanvasEvents = function () {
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
    };

    // -------------------------------------------------------------
    // Manual Validation & Editing Operations
    // -------------------------------------------------------------
    TA.activateAddTreeMode = function () {
        TA.isAddTreeMode = true;
        if (Acute3DApp.showLoadingToast) {
            Acute3DApp.showLoadingToast('Click anywhere in the 3D scene to place a new tree...');
        }
    };

    TA.handleAddTreeClick = function (e, canvas) {
        TA.isAddTreeMode = false;
        var rect = canvas.getBoundingClientRect();
        var mouse = new THREE.Vector2(
            ((e.clientX - rect.left) / rect.width) * 2 - 1,
            -((e.clientY - rect.top) / rect.height) * 2 + 1
        );

        var cam = getCam();
        if (!cam) return;
        var raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(mouse, cam);

        // Raycast against scene objects (mesh / pointcloud)
        var scene = getScene();
        if (!scene) return;
        var hits = raycaster.intersectObjects(scene.children, true);
        if (hits.length > 0) {
            var pt = hits[0].point;
            var offset = TA.getCoordinateOffset();
            var ox = offset.x, oy = offset.y, oz = offset.z;
            var heightInput = prompt('Enter Tree Height (m):', '12.0');
            var diamInput = prompt('Enter Canopy Diameter (m):', '6.0');
            if (heightInput && diamInput) {
                var th = parseFloat(heightInput);
                var td = parseFloat(diamInput);
                TA.saveManualEdit('add_tree', {
                    x: pt.x + ox,
                    y: pt.y + oy,
                    ground_z: pt.z + oz,
                    height_m: th,
                    canopy_diameter_m: td
                });
            }
        }
        if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast();
    };

    TA.deleteSelectedTree = function () {
        if (!TA.selectedTreeId) {
            alert('Please select a tree to delete first.');
            return;
        }
        if (confirm('Delete detection ' + TA.selectedTreeId + '?')) {
            TA.saveManualEdit('delete_tree', { tree_id: TA.selectedTreeId });
            var pop = document.getElementById('tree-popup-card');
            if (pop) pop.classList.remove('visible');
            TA.clearHighlight();
        }
    };

    TA.splitSelectedTree = function () {
        if (!TA.selectedTreeId) {
            alert('Please select a tree to split first.');
            return;
        }
        if (confirm('Split merged tree crown ' + TA.selectedTreeId + ' into two crowns?')) {
            TA.saveManualEdit('split_tree', { tree_id: TA.selectedTreeId });
            var pop = document.getElementById('tree-popup-card');
            if (pop) pop.classList.remove('visible');
            TA.clearHighlight();
        }
    };

    TA.mergeSelectedTree = function () {
        if (!TA.selectedTreeId) {
            alert('Please select the first tree to merge.');
            return;
        }
        var targetId = prompt('Enter the second Tree ID to merge with ' + TA.selectedTreeId + ':');
        if (targetId && targetId.trim() !== TA.selectedTreeId) {
            var exists = TA.trees.some(function (t) { return t.id === targetId.trim(); });
            if (!exists) {
                alert('Tree ID "' + targetId.trim() + '" not found in current dataset.');
                return;
            }
            TA.saveManualEdit('merge_trees', { tree_ids: [TA.selectedTreeId, targetId.trim()] });
            var pop = document.getElementById('tree-popup-card');
            if (pop) pop.classList.remove('visible');
            TA.clearHighlight();
        }
    };

    TA.pushHistoryState = function () {
        // Push snapshot of current state for undo
        var snapshot = {
            trees: JSON.parse(JSON.stringify(TA.trees)),
            summary: JSON.parse(JSON.stringify(TA.summary))
        };
        TA.historyStack = TA.historyStack.slice(0, TA.historyIdx + 1);
        TA.historyStack.push(snapshot);
        if (TA.historyStack.length > 25) TA.historyStack.shift();
        TA.historyIdx = TA.historyStack.length - 1;
    };

    TA.undo = function () {
        if (TA.historyIdx > 0) {
            TA.historyIdx--;
            var prev = TA.historyStack[TA.historyIdx];
            TA.trees = JSON.parse(JSON.stringify(prev.trees));
            TA.summary = JSON.parse(JSON.stringify(prev.summary));
            TA.updateKPIDisplay();
            TA.applyFiltersAndRender();
            TA.render3DTreeLayers({ trees: TA.trees });
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('Undo applied. Total trees: ' + TA.summary.total_trees);
                setTimeout(function () { if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast(); }, 1500);
            }
        } else {
            alert('No more actions to undo.');
        }
    };

    TA.redo = function () {
        if (TA.historyIdx < TA.historyStack.length - 1) {
            TA.historyIdx++;
            var next = TA.historyStack[TA.historyIdx];
            TA.trees = JSON.parse(JSON.stringify(next.trees));
            TA.summary = JSON.parse(JSON.stringify(next.summary));
            TA.updateKPIDisplay();
            TA.applyFiltersAndRender();
            TA.render3DTreeLayers({ trees: TA.trees });
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('Redo applied. Total trees: ' + TA.summary.total_trees);
                setTimeout(function () { if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast(); }, 1500);
            }
        } else {
            alert('No more actions to redo.');
        }
    };

    TA.saveManualEdit = function (action, payload) {
        if (!TA.currentJobId) {
            alert('No active analysis job to edit.');
            return;
        }

        // Save history state before mutation
        TA.pushHistoryState();

        fetch('/api/tree/save_edits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                job_id: TA.currentJobId,
                action: action,
                payload: payload
            })
        })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            if (data.error) throw new Error(data.error);
            TA.summary = data.summary;
            TA.trees = data.trees;
            TA.updateKPIDisplay();
            TA.applyFiltersAndRender();
            TA.render3DTreeLayers(data);
            TA.pushHistoryState();
            if (Acute3DApp.showLoadingToast) {
                Acute3DApp.showLoadingToast('Tree edit saved. Count recalculated: ' + data.summary.total_trees);
                setTimeout(function () { if (Acute3DApp.hideLoadingToast) Acute3DApp.hideLoadingToast(); }, 2000);
            }
        })
        .catch(function (e) {
            alert('Error applying edit: ' + e.message);
        });
    };

    // -------------------------------------------------------------
    // Export Downloads
    // -------------------------------------------------------------
    TA.downloadExport = function (fmt) {
        if (!TA.currentJobId) {
            alert('Please run or load a tree analysis first.');
            return;
        }
        var url = '/api/tree/export?format=' + encodeURIComponent(fmt) + '&job_id=' + encodeURIComponent(TA.currentJobId);
        var a = document.createElement('a');
        a.href = url;
        a.download = '';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    // Auto-init on page load
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        setTimeout(TA.init, 800);
    } else {
        window.addEventListener('DOMContentLoaded', function () {
            setTimeout(TA.init, 800);
        });
    }

})(window);

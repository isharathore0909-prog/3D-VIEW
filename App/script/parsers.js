/**
 * 3D Geometry Parsers (OBJ, STL, PLY) for Three.js
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};

    Acute3DApp.parsers = {
        // Wavefront OBJ
        parseOBJ: function (text) {
            var geom = new THREE.Geometry();
            var lines = text.split('\n');
            for (var i = 0; i < lines.length; i++) {
                var l = lines[i].trim();
                if (l.indexOf('v ') === 0) {
                    var v = l.split(/\s+/).slice(1).map(Number);
                    geom.vertices.push(new THREE.Vector3(v[0], v[1], v[2]));
                } else if (l.indexOf('f ') === 0) {
                    var f = l.split(/\s+/).slice(1).map(function (p) {
                        return parseInt(p.split('/')[0], 10) - 1;
                    });
                    if (f.length >= 3) {
                        geom.faces.push(new THREE.Face3(f[0], f[1], f[2]));
                        if (f.length === 4) geom.faces.push(new THREE.Face3(f[0], f[2], f[3]));
                    }
                }
            }
            return geom;
        },

        // Stereolithography STL (Binary & ASCII)
        parseSTL: function (buffer) {
            var geom = new THREE.Geometry();
            var reader = new DataView(buffer);
            var isAscii = false;

            if (buffer.byteLength >= 80) {
                var header = new TextDecoder('ascii').decode(new Uint8Array(buffer, 0, 80));
                if (header.indexOf('solid') === 0 && new TextDecoder().decode(buffer).indexOf('facet') > -1) {
                    isAscii = true;
                }
            }

            if (isAscii) {
                var text = new TextDecoder().decode(buffer);
                var vRegex = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g, m, pts = [];
                while ((m = vRegex.exec(text)) !== null) pts.push(new THREE.Vector3(+m[1], +m[2], +m[3]));
                for (var j = 0; j < pts.length; j += 3) {
                    var vi = geom.vertices.length;
                    geom.vertices.push(pts[j], pts[j + 1], pts[j + 2]);
                    geom.faces.push(new THREE.Face3(vi, vi + 1, vi + 2));
                }
                return geom;
            }

            // Binary STL
            var faces = reader.getUint32(80, true);
            var offset = 84;
            for (var i = 0; i < faces && offset + 50 <= buffer.byteLength; i++) {
                offset += 12; // skip normal
                var idx = geom.vertices.length;
                for (var v = 0; v < 3; v++) {
                    geom.vertices.push(new THREE.Vector3(
                        reader.getFloat32(offset, true),
                        reader.getFloat32(offset + 4, true),
                        reader.getFloat32(offset + 8, true)
                    ));
                    offset += 12;
                }
                geom.faces.push(new THREE.Face3(idx, idx + 1, idx + 2));
                offset += 2; // skip attribute byte count
            }
            return geom;
        },

        // Polygon File Format PLY (ASCII)
        parsePLY: function (text) {
            var geom = new THREE.Geometry();
            var lines = text.split('\n');
            var isHeader = true, numVerts = 0, vCount = 0;

            for (var i = 0; i < lines.length; i++) {
                var l = lines[i].trim();
                if (!l) continue;
                if (isHeader) {
                    if (l.indexOf('element vertex') === 0) numVerts = parseInt(l.split(/\s+/)[2], 10);
                    else if (l === 'end_header') isHeader = false;
                } else if (vCount < numVerts) {
                    var p = l.split(/\s+/).map(Number);
                    geom.vertices.push(new THREE.Vector3(p[0], p[1], p[2]));
                    vCount++;
                } else {
                    var f = l.split(/\s+/).map(Number);
                    if (f[0] >= 3) {
                        geom.faces.push(new THREE.Face3(f[1], f[2], f[3]));
                        if (f[0] === 4) geom.faces.push(new THREE.Face3(f[1], f[3], f[4]));
                    }
                }
            }
            return geom;
        }
    };

})(window);


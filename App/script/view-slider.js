/**
 * 2D / 3D Slidebar and View Controller for Acute3D 3MX Viewer
 * Provides:
 * - 2D / 3D Quick Toggle (Slide Buttons)
 * - Continuous Slidebar (Slider for smooth tilt transition between 2D and 3D)
 * - Automatic synchronization with user mouse gestures and OrbitControls
 * - Integrated trigger for Universal 3D Model Loader
 */
(function (global) {
    'use strict';

    var Acute3DApp = global.Acute3DApp = global.Acute3DApp || {};

    var state = {
        isReady: false,
        is3DReady: false,
        is2D: false,
        currentPercent: 85, // 0 = 2D (top-down), 100 = 3D (oblique perspective)
        isAnimating: false,
        saved3DPercent: 85
    };

    var MIN_POLAR = 0.005; // ~0.29 degrees, looking directly down (2D)
    var MAX_POLAR = 1.05;  // ~60.16 degrees, standard 3D oblique perspective

    function initTopBarUI() {
        if (document.getElementById('acute3d-view-controller')) return;

        // Ensure loader modal and toast are ready
        if (typeof Acute3DApp.initDataLoaderUI === 'function') {
            Acute3DApp.initDataLoaderUI();
        }

        var topBar = document.createElement('div');
        topBar.id = 'acute3d-view-controller';
        topBar.innerHTML = `
            <div class="ac-bar-card">
                <!-- Universal 3D Model Loader Trigger Button -->
                <button id="ac-btn-loader" class="ac-btn-loader" title="Open 3D Model (3MX, 3MXB, OBJ, STL, PLY)">
                    <svg class="ac-icon" viewBox="0 0 24 24">
                        <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/>
                    </svg>
                    <span>Load 3D File</span>
                </button>

                <!-- Active Model Name Tag -->
                <div class="ac-dataset-badge" title="Active 3D Model">
                    <span class="ac-status-dot"></span>
                    <span id="ac-dataset-name" class="ac-dataset-tag">${Acute3DApp.state ? Acute3DApp.state.currentSceneName : 'Production_3'}</span>
                </div>

                <div class="ac-bar-divider"></div>

                <!-- Unified View Controller: 2D ↔ Tilt Slider ↔ 3D -->
                <div class="ac-view-controller-group">
                    <button id="ac-btn-2d" class="ac-btn-view" title="Top-Down Nadir (2D View)">
                        <svg class="ac-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/></svg>
                        <span>2D Nadir</span>
                    </button>

                    <div class="ac-slider-track-wrap" title="Smooth Camera Tilt">
                        <input type="range" id="ac-slidebar" class="ac-slidebar" min="0" max="100" value="85" title="Smooth Camera Tilt (0% Nadir ↔ 100% Oblique)">
                    </div>

                    <button id="ac-btn-3d" class="ac-btn-view active" title="Perspective Orbit (3D View)">
                        <svg class="ac-icon" viewBox="0 0 24 24"><path d="M21 16.5l-9 5.25-9-5.25V7.5l9-5.25 9 5.25v9zM12 4.15L5.04 8.21 12 12.27l6.96-4.06L12 4.15zM4.5 9.87v6.62l6.75 3.94v-6.62L4.5 9.87zm15 0l-6.75 3.94v6.62l6.75-3.94V9.87z"/></svg>
                        <span>3D Orbit</span>
                    </button>
                </div>
                <div class="ac-bar-divider"></div>
                <!-- Tree Analysis & Measurement Trigger Button -->
                <button id="ac-btn-tree-module" class="ac-btn-tree-module" title="AI-Powered Tree Analysis & Measurement">
                    <span class="ac-tree-icon">🌲</span>
                    <span>Tree Analysis</span>
                </button>


            </div>
        `;

        document.body.appendChild(topBar);
        bindEvents();
    }

    // Set camera tilt angle smoothly from percentage (0 = 2D, 100 = 3D)
    function setCameraTilt(percent, updateSlider) {
        var c3d = Acute3DApp.getCanvas3D();
        var controls = Acute3DApp.getControls(c3d);
        var camera = Acute3DApp.getCamera(c3d);

        if (!c3d || !controls || !camera || !controls.target) return;

        percent = Math.max(0, Math.min(100, percent));
        state.currentPercent = percent;

        var targetPhi = MIN_POLAR + (percent / 100) * (MAX_POLAR - MIN_POLAR);

        var offset = camera.position.clone().sub(controls.target);
        offset.applyQuaternion(controls.quat);

        var radius = offset.length();
        if (radius < 1) radius = 100;
        var theta = Math.atan2(offset.x, offset.z);

        offset.x = radius * Math.sin(targetPhi) * Math.sin(theta);
        offset.y = radius * Math.cos(targetPhi);
        offset.z = radius * Math.sin(targetPhi) * Math.cos(theta);
        offset.applyQuaternion(controls.quatInverse);

        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);

        controls.update();
        c3d.updateCanvas();
        if (c3d._updateScene) c3d._updateScene();

        updateUIState(percent, updateSlider);
    }

    function updateUIState(percent, updateSlider) {
        var slider = document.getElementById('ac-slidebar');
        var btn2D = document.getElementById('ac-btn-2d');
        var btn3D = document.getElementById('ac-btn-3d');

        if (updateSlider && slider) {
            slider.value = percent;
        }

        var is2DMode = percent <= 5;
        state.is2D = is2DMode;

        if (btn2D && btn3D) {
            if (is2DMode) {
                btn2D.classList.add('active');
                btn3D.classList.remove('active');
            } else {
                btn2D.classList.remove('active');
                btn3D.classList.add('active');
            }
        }

        var c3d = Acute3DApp.getCanvas3D();
        var controls = Acute3DApp.getControls(c3d);
        if (controls) {
            if (is2DMode) {
                controls.enableOrbitMode(false); // Left click is PAN in 2D
            } else {
                controls.enableOrbitMode(true);  // Left click is ORBIT in 3D
            }
        }
    }

    // Smooth animation between camera tilts
    function animateToPercent(targetPercent, duration) {
        if (state.isAnimating) return;
        state.isAnimating = true;

        var startPercent = state.currentPercent;
        var startTime = performance.now();
        duration = duration || 500;

        function step(now) {
            var elapsed = now - startTime;
            var progress = Math.min(1, elapsed / duration);

            var ease = progress < 0.5
                ? 4 * progress * progress * progress
                : 1 - Math.pow(-2 * progress + 2, 3) / 2;

            var current = startPercent + (targetPercent - startPercent) * ease;
            setCameraTilt(current, true);

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                state.isAnimating = false;
                setCameraTilt(targetPercent, true);
            }
        }

        requestAnimationFrame(step);
    }

    // Sync slidebar when user rotates scene via mouse in 3D
    function readCameraToSlider() {
        if (state.isAnimating) return;
        var c3d = Acute3DApp.getCanvas3D();
        var controls = Acute3DApp.getControls(c3d);
        var camera = Acute3DApp.getCamera(c3d);
        if (!c3d || !controls || !camera || !controls.target) return;

        var offset = camera.position.clone().sub(controls.target);
        offset.applyQuaternion(controls.quat);
        var phi = Math.atan2(Math.sqrt(offset.x * offset.x + offset.z * offset.z), offset.y);

        var pct = ((phi - MIN_POLAR) / (MAX_POLAR - MIN_POLAR)) * 100;
        pct = Math.max(0, Math.min(100, pct));
        state.currentPercent = pct;
        updateUIState(pct, true);
    }

    function bindEvents() {
        var btn2D = document.getElementById('ac-btn-2d');
        var btn3D = document.getElementById('ac-btn-3d');
        var slider = document.getElementById('ac-slidebar');
        var btnLoader = document.getElementById('ac-btn-loader');
        var barCard = document.querySelector('.ac-bar-card');

        // Prevent top bar click/touch events from rotating underlying 3D canvas
        ['mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'wheel', 'keydown', 'keypress', 'keyup'].forEach(function (evtName) {
            if (barCard) {
                barCard.addEventListener(evtName, function (e) {
                    e.stopPropagation();
                });
            }
        });

        if (btn2D) {
            btn2D.addEventListener('click', function (e) {
                e.stopPropagation();
                if (state.currentPercent > 10) {
                    state.saved3DPercent = state.currentPercent;
                }
                animateToPercent(0, 500);
            });
        }

        if (btn3D) {
            btn3D.addEventListener('click', function (e) {
                e.stopPropagation();
                var target = state.saved3DPercent > 20 ? state.saved3DPercent : 85;
                animateToPercent(target, 500);
            });
        }

        if (slider) {
            slider.addEventListener('input', function (e) {
                var val = parseFloat(e.target.value);
                setCameraTilt(val, false);
            });
        }

        // Trigger Data Loader Modal
        if (btnLoader) {
            btnLoader.addEventListener('click', function (e) {
                e.stopPropagation();
                if (typeof Acute3DApp.openModal === 'function') {
                    Acute3DApp.openModal();
                }
            });
        }

        // Trigger Tree Analysis Module Drawer is handled directly by Acute3DApp.TreeAnalyzer

        // Expose ViewSlider API
        Acute3DApp.ViewSlider = {
            setTilt: setCameraTilt,
            animateTo: animateToPercent,
            getState: function () { return state; }
        };


        // Auto open modal if test query parameter present
        if (location.search.indexOf('openModal=1') !== -1) {
            if (typeof Acute3DApp.openModal === 'function') {
                Acute3DApp.openModal();
                var m = location.search.match(/tab=([a-z0-9_-]+)/i);
                if (m && m[1]) {
                    var btn = document.querySelector('.ac-tab-pill[data-tab="' + m[1] + '"]');
                    if (btn) btn.click();
                }
            }
        }
    }

    function checkViewerReady() {
        if (!state.isReady && document.body) {
            state.isReady = true;
            initTopBarUI();
        }

        var c3d = Acute3DApp.getCanvas3D();
        var controls = Acute3DApp.getControls(c3d);
        var camera = Acute3DApp.getCamera(c3d);

        if (c3d && controls && camera && controls.target) {
            if (!state.is3DReady) {
                state.is3DReady = true;
                readCameraToSlider();

                if (c3d.__kg && Acute3DApp.state) {
                    Acute3DApp.state.currentSceneName = c3d.__kg;
                    if (Acute3DApp.updateDatasetBadge) Acute3DApp.updateDatasetBadge(c3d.__kg);
                    if (Acute3DApp.addRecentScene) Acute3DApp.addRecentScene(c3d.__kg, c3d.__ke + c3d.__kf, '3MX Scene');
                }

                if (c3d.ac3dPLOD && !c3d.ac3dPLOD.isSceneLoaded() && Acute3DApp.showLoadingToast) {
                    Acute3DApp.showLoadingToast('Loading ' + (Acute3DApp.state ? Acute3DApp.state.currentSceneName : '') + '...');
                    var pollLoaded = setInterval(function () {
                        if (c3d.ac3dPLOD && c3d.ac3dPLOD.isSceneLoaded()) {
                            clearInterval(pollLoaded);
                            if (Acute3DApp.hideLoadingToast) {
                                Acute3DApp.hideLoadingToast('Loaded successfully!');
                            }
                        }
                    }, 400);
                }

                // Auto open modal if test query parameter present
                if (location.search.indexOf('openModal=1') !== -1) {
                    setTimeout(function () {
                        if (typeof Acute3DApp.openModal === 'function') {
                            Acute3DApp.openModal();
                            var m = location.search.match(/tab=([a-z0-9_-]+)/i);
                            if (m && m[1]) {
                                var btn = document.querySelector('.ac-tab-pill[data-tab="' + m[1] + '"]');
                                if (btn) btn.click();
                            }
                        }
                    }, 100);
                }

                // Hook canvas events
                var canvasElem = (c3d.__jU && c3d.__jU.getCanvas) ? c3d.__jU.getCanvas() : document.querySelector('canvas');
                if (canvasElem && !canvasElem.__acSliderHooked) {
                    canvasElem.__acSliderHooked = true;
                    canvasElem.addEventListener('mouseup', function () {
                        setTimeout(readCameraToSlider, 50);
                    });
                    canvasElem.addEventListener('touchend', function () {
                        setTimeout(readCameraToSlider, 50);
                    });
                    canvasElem.addEventListener('wheel', function () {
                        setTimeout(readCameraToSlider, 50);
                    });
                }
            }
        } else {
            setTimeout(checkViewerReady, 250);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', checkViewerReady);
    } else {
        checkViewerReady();
    }

})(window);

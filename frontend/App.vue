<template>
  <div class="main">
    <transition name="loader-fade">
      <div
        v-if="showLoader"
        class="loading-screen"
        :class="{ 'loading-screen--exit': exiting }"
        aria-live="polite"
        aria-busy="true"
      >
        <div class="loading-screen__backdrop" aria-hidden="true">
          <div class="loading-screen__aurora"></div>
          <div class="loading-screen__grid"></div>
          <div class="loading-screen__vignette"></div>
          <div class="loading-screen__glow loading-screen__glow--one"></div>
          <div class="loading-screen__glow loading-screen__glow--two"></div>
          <div class="loading-screen__glow loading-screen__glow--three"></div>
          <div class="loading-screen__particles"></div>
          <div class="loading-screen__scanline"></div>
        </div>
        <div class="loading-brand">
          <div class="loading-logo-mark" aria-hidden="true">
            <span class="loading-orbit loading-orbit--outer"></span>
            <span class="loading-orbit loading-orbit--inner"></span>
            <span class="loading-logo-mark__ring"></span>
            <span class="loading-logo-mark__inner">SE</span>
          </div>
          <h1 class="loading-title">SimpleEngine</h1>
          <p class="loading-tagline">Interactive 3D Experience</p>
        </div>
        <div class="loading-progress-wrap">
          <div class="loading-progress-track">
            <div class="loading-progress-bar" :style="{ width: progress + '%' }">
              <span class="loading-progress-shine"></span>
            </div>
          </div>
          <div class="loading-progress-meta">
            <span class="loading-status">{{ statusText }}</span>
            <span class="loading-percent">{{ progress }}%</span>
          </div>
        </div>
        <p class="loading-footer">Real-time WebGL · SimpleEngine</p>
      </div>
    </transition>
    <div v-if="!showLoader" class="overlay-toolbar">
      <button class="overlay-btn" type="button" title="Respawn" aria-label="Respawn" @click="respawnCharacter">
        <svg class="overlay-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 6V3L8 7l4 4V8c2.76 0 5 2.24 5 5 0 1.02-.31 1.96-.84 2.75l1.46 1.46A6.96 6.96 0 0 0 19 13c0-3.87-3.13-7-7-7zm0 10c-2.76 0-5-2.24-5-5 0-1.02.31-1.96.84-2.75L6.38 6.79A6.96 6.96 0 0 0 5 13c0 3.87 3.13 7 7 7v3l4-4-4-4v3z" fill="currentColor"/>
        </svg>
      </button>
      <button class="overlay-btn" type="button" :title="isNight ? 'Switch to day' : 'Switch to night'" :aria-label="isNight ? 'Switch to day' : 'Switch to night'" @click="toggleTimeOfDay">
        <svg v-if="!isNight" class="overlay-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.8 1.42-1.42zM1 13h3v-2H1v2zm10 9h2v-3h-2v3zm8.24-2.16 1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 13h3v-2h-3v2zM4.22 19.78l1.41 1.41 1.8-1.79-1.42-1.41-1.79 1.79zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z" fill="currentColor"/>
        </svg>
        <svg v-else class="overlay-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z" fill="currentColor"/>
        </svg>
      </button>
    </div>
    <div class="controls-hint" id="controls-hint">WASD to walk · Arrow keys look · V toggle view · Shift run · Space jump · E door · F car · Mouse orbit</div>
    <div class="compass" id="compass" aria-hidden="true">
      <div class="compass-face">
        <span class="compass-cardinal compass-n">N</span>
        <span class="compass-cardinal compass-e">E</span>
        <span class="compass-cardinal compass-s">S</span>
        <span class="compass-cardinal compass-w">W</span>
        <div class="compass-needle" id="compass-needle">
          <span class="compass-needle-tip"></span>
          <span class="compass-needle-tail"></span>
        </div>
        <div class="compass-hub"></div>
      </div>
    </div>
  </div>
</template>

<script>

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from '@pixiv/three-vrm-animation';
import { loadMixamoAnimation } from './loadMixamoAnimation.js';
import { characterArmatureRigMap } from './mixamoVRMRigMap.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import shedGlbUrl from '../models/shed/4mShed.glb?url';
import carGlbUrl from '../models/cars/2105bk.glb?url';

// There is code for two viewers included in this program (GLB/VRM)
// Only one can be enabled at a time - Used notes to disable unused code for now.

// This is the VRM loader

let container, controls;
let camera, scene, renderer;
let currentVrm;
let mixer;
let baseIdleAction;
let overlayAction;
let animationMode = 'none';
const CROSSFADE_DURATION = 0.35;
let isMoving = false;
let isJumping = false;
let verticalVelocity = 0;
let jumpCount = 0;
let characterElevation = 0;
let ladderDismountActive = false;
const clouds = [];
const clock = new THREE.Clock();
const PLATFORM_RADIUS = 19;
const SHED_POSITION = new THREE.Vector3(-5.5, 0, 5.5);
const CHARACTER_SPAWN = new THREE.Vector3(5.5, 0, -5.5);
const CHARACTER_SPAWN_FACING_Y = Math.atan2(
	SHED_POSITION.x - CHARACTER_SPAWN.x,
	SHED_POSITION.z - CHARACTER_SPAWN.z,
) + Math.PI;
/** Local Y in the shed model where grass meets the basement (top of grey base). */
const SHED_GROUND_LOCAL_Y = 3.1;
const DOOR_INTERACT_DISTANCE = 2.4;
const CAR_INTERACT_DISTANCE = 2.8;
const CAR_CAMERA_ORBIT_SPEED = 4.9;
const DOOR_OPEN_ANGLE = Math.PI / 2;
const CONTROLS_HINT_DEFAULT = 'WASD to walk · Arrow keys look · V toggle view · Shift run · Space jump · E door · F car · Mouse orbit';
const CHARACTER_RADIUS = 0.42;
const CHARACTER_HEIGHT = 1.85;
const FIRST_PERSON_EYE_HEIGHT = 1.55;
const FIRST_PERSON_DISTANCE = 0.05;
const THIRD_PERSON_DISTANCE = 5.5;
let isFirstPerson = false;
const staticColliders = [];
const vehicleBlockers = [];
const mountainVehicleBlockers = [];
const standableSurfaces = [];
const mountainRingState = { walkableRadius: PLATFORM_RADIUS - 0.9 };
const doorCollider = { object: null };
const collisionBox = new THREE.Box3();
const SHED_INTERIOR_FLOOR_Y = 0;
const SHED_BASEMENT_FLOOR_Y = -3.05;
const LADDER_ASSIST_ABOVE_TOP = 0.28;
const DEFAULT_CAMERA_FOV = 60;
const DRIVE_FP_FOV = 78;
const DRIVE_TP_DISTANCE = 8.5;
const DRIVE_TP_HEIGHT = 2.15;
const DRIVE_FP_LOOK_DISTANCE = 12;
const BASEMENT_LIGHT_LAYER = 1;
const SHED_INTERIOR_LIGHT_LAYER = 2;
const SHED_OUTDOOR_LIGHT_LAYER = 3;
const SHED_BASEMENT_MESH_COLLIDER_SKIP = new Set(['Cube', 'Cube.001']);
const shedBasementState = {
	active: false,
	interiorMin: new THREE.Vector3(),
	interiorMax: new THREE.Vector3(),
	hatchCenter: new THREE.Vector3(),
	hatchHalfSize: 0.44,
	floorY: SHED_BASEMENT_FLOOR_Y,
	interiorFloorY: SHED_INTERIOR_FLOOR_Y,
	ladderActive: false,
	ladderMin: new THREE.Vector3(),
	ladderMax: new THREE.Vector3(),
	ladderTopY: SHED_INTERIOR_FLOOR_Y + 0.15,
	ladderAssistMaxY: SHED_INTERIOR_FLOOR_Y + 0.45,
};
const shedState = {
	root: null,
	doorPivot: null,
	lightFixture: null,
	basementLight: null,
	outdoorDoorLight: null,
	outdoorDoorBulb: null,
	indoorBulbLight: null,
	indoorFillLight: null,
	indoorBulbMesh: null,
	indoorCornerLights: [],
	basementBulbLight: null,
	basementFillLight: null,
	basementCornerLights: [],
	doorOpen: false,
	doorAngle: 0,
	doorTargetAngle: 0,
	interactPoint: new THREE.Vector3(),
	canInteract: false,
};
const carState = {
	root: null,
	isDriving: false,
	canEnter: false,
	interactPoint: new THREE.Vector3(),
	entryLocal: new THREE.Vector3(),
	exitLocal: new THREE.Vector3(),
	groundY: 0,
	velocity: 0,
	steerAngle: 0,
	maxSpeed: 13,
	acceleration: 18,
	brakeForce: 32,
	friction: 10,
	steerSpeed: 5.6,
	wheelMeshes: [],
	wheelSpin: 0,
	hullLocal: new THREE.Box3(),
	driverSeatLocal: new THREE.Vector3(),
	driverEyeLiftLocal: 0.38,
	driverEyeForwardLocal: 0.08,
	drivingWasFirstPerson: false,
	driveLookYaw: 0,
	driveLookPitch: 0,
	driveOrbitYaw: 0,
	driveOrbitPitch: 0,
};
const carDriverSeatWorld = new THREE.Vector3();
const carDrivingEye = new THREE.Vector3();
const carDrivingLookDir = new THREE.Vector3();
const carDrivingLookLocal = new THREE.Vector3();
const carDrivingLookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const DEFAULT_DRIVE_LOOK_PITCH = -0.06;
const carChaseLocalOffset = new THREE.Vector3();
const carWorldHullBox = new THREE.Box3();
const carHullCorner = new THREE.Vector3();
const CAR_HULL_SURFACE_PAD = 0.08;
const CAR_VEHICLE_COLLISION_MARGIN = 0.1;
const carForward = new THREE.Vector3();
const carMoveDelta = new THREE.Vector3();
const carCameraTarget = new THREE.Vector3();
const carCameraOffset = new THREE.Vector3();
const carCameraDesired = new THREE.Vector3();
const drivewayState = {
	active: false,
	min: new THREE.Vector3(),
	max: new THREE.Vector3(),
	group: null,
};
const SHED_COLLIDER_EXCLUDE = new Set([
	'Cube004', 'Cube.004', 'Cube006', 'Cube.006', 'Cube012', 'Cube.012',
	'Cube011', 'Cube.011', 'Cube011_1', 'Cube.011_1',
]);
const SHED_INTERIOR_MESH_COLLIDER_SKIP = new Set([
	'Cube002', 'Cube.002', 'Cube003', 'Cube.003', 'Cube005', 'Cube.005',
	'Cube007', 'Cube.007', 'Cube008', 'Cube.008', 'Cube009', 'Cube.009',
	'Cube035', 'Cube.035', 'Cube063', 'Cube.063',
]);
const SHED_LIGHT_FIXTURE_SKIP = new Set([
	'ShedOutdoorDoorLight',
	'OutdoorDoorBulb',
	'ShedLightFixture',
	'Door',
]);
const WALL_THICKNESS = 0.14;

function setControlsHint(text) {
	const el = document.getElementById('controls-hint');
	if (el) {
		el.textContent = text;
	}
}

function refreshControlsHint() {
	if (carState.isDriving) {
		setControlsHint('WASD drive · A/D steer · Arrow keys look · V camera · F exit');
		return;
	}
	if (isInBasement() && isNearBasementLadderXZ(characterPosition.x, characterPosition.z)) {
		setControlsHint('Hold W to climb · Space to jump down');
		return;
	}
	if (isOverShedHatch(characterPosition.x, characterPosition.z) && characterElevation >= SHED_INTERIOR_FLOOR_Y - 0.1) {
		setControlsHint('Walk or Space to drop into basement');
		return;
	}
	if (carState.canEnter) {
		setControlsHint('Press F to enter the car');
		return;
	}
	if (shedState.canInteract) {
		setControlsHint(`Press E to ${shedState.doorOpen ? 'close' : 'open'} the shed door`);
		return;
	}
	setControlsHint(CONTROLS_HINT_DEFAULT);
}

const compassUp = new THREE.Vector3(0, 1, 0);
const compassForward = new THREE.Vector3();
const compassRight = new THREE.Vector3();
const compassMoveDir = new THREE.Vector3();

function updateCompass() {
	const needle = document.getElementById('compass-needle');
	if (!needle || !camera) {
		return;
	}

	camera.getWorldDirection(compassForward);
	compassForward.y = 0;
	if (compassForward.lengthSq() < 1e-6) {
		return;
	}
	compassForward.normalize();

	if (carState.isDriving && carState.root) {
		carForward.set(0, 0, 1).applyQuaternion(carState.root.quaternion);
		carForward.y = 0;
		if (carForward.lengthSq() > 1e-6) {
			carForward.normalize();
			compassMoveDir.copy(carForward);
		} else {
			return;
		}
	} else {
		const isMoving = keys.forward || keys.back || keys.left || keys.right;
		if (isMoving) {
			compassRight.crossVectors(compassForward, compassUp).normalize();
			compassMoveDir.set(0, 0, 0);
			if (keys.forward) compassMoveDir.add(compassForward);
			if (keys.back) compassMoveDir.sub(compassForward);
			if (keys.left) compassMoveDir.sub(compassRight);
			if (keys.right) compassMoveDir.add(compassRight);
			if (compassMoveDir.lengthSq() < 1e-6) {
				return;
			}
			compassMoveDir.normalize();
		} else {
			compassMoveDir.copy(compassForward);
		}
	}

	const headingDeg = THREE.MathUtils.radToDeg(Math.atan2(compassMoveDir.x, compassMoveDir.z));
	needle.style.transform = `translate(-50%, -50%) rotate(${headingDeg}deg)`;
}
const characterPosition = new THREE.Vector3().copy(CHARACTER_SPAWN);
const locomotionClips = {};
const keys = {
	forward: false,
	back: false,
	left: false,
	right: false,
	run: false,
};
const cameraKeys = {
	left: false,
	right: false,
	up: false,
	down: false,
};
const CAMERA_ORBIT_SPEED = 2.4;
const cameraOrbitOffset = new THREE.Vector3();
const cameraOrbitSpherical = new THREE.Spherical();
const sunDirection = new THREE.Vector3(0.45, 0.88, 0.4).normalize();
const moonDirection = new THREE.Vector3(-0.38, 0.86, 0.34).normalize();
const timeOfDayState = {
	targetNight: 0,
	blend: 0,
};
let ambientLight;
let hemisphereLight;
let fillLight;
let bounceLight;
let moonLight;
let moonFillLight;

function lerpAngle(from, to, t) {
	const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	return from + delta * t;
}

function resetCameraKeys() {
	cameraKeys.left = false;
	cameraKeys.right = false;
	cameraKeys.up = false;
	cameraKeys.down = false;
}

const MOVE_SPEED = 3.2;
const RUN_SPEED = 6.0;
const GRAVITY = -22;
const JUMP_FORCE = 7;
const DOUBLE_JUMP_FORCE = 6;
const MAX_JUMPS = 2;

const LOCOMOTION_ANIMATION_URLS = {
	Walk: '/animations/walk.fbx',
	Run: '/animations/run.fbx',
	Jump: '/animations/jump.fbx',
	Idle: '/animations/idle.fbx',
};
let skyUniforms;
let grassUniforms;
let sunLight;
let platformMesh;
let grassBlades;
let composer;
let bloomPass;
let ssaoPass;
let sceneEnvironment;
const MOUNTAIN_INNER_RADIUS = PLATFORM_RADIUS - 0.2;
const MOUNTAIN_RADIAL_DEPTH = 3.1;
const MOUNTAIN_OUTER_BUMP = 0.95;
const rockUniforms = {
	uTime: { value: 0 },
	uWetness: { value: 0 },
	uSunDirection: { value: sunDirection.clone() },
	uSunColor: { value: new THREE.Color(0xfff4d0) },
};
const vrmLoader = new GLTFLoader();
vrmLoader.register((parser) => new VRMLoaderPlugin(parser));

const vrmaLoader = new GLTFLoader();
vrmaLoader.register((parser) => new VRMAnimationLoaderPlugin(parser));

const LOADING_STEPS = [
	{ label: 'Initializing renderer', weight: 8 },
	{ label: 'Generating terrain', weight: 12 },
	{ label: 'Building atmosphere', weight: 10 },
	{ label: 'Setting up lighting', weight: 8 },
	{ label: 'Loading shed', weight: 18 },
	{ label: 'Loading vehicle', weight: 14 },
	{ label: 'Loading character', weight: 22 },
	{ label: 'Preparing animations', weight: 10 },
	{ label: 'Warming up graphics', weight: 8 },
];
const LOADING_TOTAL_WEIGHT = LOADING_STEPS.reduce((sum, step) => sum + step.weight, 0);
let loadingVm = null;

function setLoadingStep(stepIndex, fraction = 1) {
	if (!loadingVm || stepIndex < 0 || stepIndex >= LOADING_STEPS.length) {
		return;
	}

	let weightBefore = 0;
	for (let i = 0; i < stepIndex; i++) {
		weightBefore += LOADING_STEPS[i].weight;
	}

	const step = LOADING_STEPS[stepIndex];
	const progress = ((weightBefore + step.weight * THREE.MathUtils.clamp(fraction, 0, 1)) / LOADING_TOTAL_WEIGHT) * 100;
	loadingVm.progress = Math.min(100, Math.round(progress));
	loadingVm.statusText = step.label;
}

function applyLoadingProgress(stepIndex, xhr, startFraction = 0.05, span = 0.85) {
	if (!xhr.total) {
		return;
	}
	setLoadingStep(stepIndex, startFraction + span * (xhr.loaded / xhr.total));
}

async function delay(ms) {
	await new Promise((resolve) => {
		window.setTimeout(resolve, ms);
	});
}

async function finishLoading() {
	if (!loadingVm) {
		return;
	}

	setLoadingStep(LOADING_STEPS.length - 1, 1);
	loadingVm.progress = 100;
	loadingVm.statusText = 'Ready';
	await delay(1200);
	loadingVm.exiting = true;
	await delay(850);
	loadingVm.showLoader = false;
}

function setupInitialCameraView() {
	if (!camera || !controls) {
		return;
	}

	const followTarget = new THREE.Vector3(CHARACTER_SPAWN.x, 0.9, CHARACTER_SPAWN.z);
	const towardShed = new THREE.Vector3(
		SHED_POSITION.x - CHARACTER_SPAWN.x,
		0,
		SHED_POSITION.z - CHARACTER_SPAWN.z,
	);
	if (towardShed.lengthSq() > 1e-6) {
		towardShed.normalize();
	} else {
		towardShed.set(0, 0, -1);
	}

	cameraOrbitOffset.set(
		-towardShed.x * THIRD_PERSON_DISTANCE,
		1.3,
		-towardShed.z * THIRD_PERSON_DISTANCE,
	);

	controls.target.copy(followTarget);
	camera.position.copy(followTarget).add(cameraOrbitOffset);
	cameraOrbitSpherical.setFromVector3(cameraOrbitOffset);
	controls.update();
}

async function renderWarmupFrame() {
	const poseDelta = 1 / 60;
	if (mixer) {
		mixer.update(poseDelta);
	}
	if (currentVrm) {
		currentVrm.update(poseDelta);
	}
	if (composer) {
		composer.render();
	} else if (renderer && scene && camera) {
		renderer.render(scene, camera);
	}
	await new Promise((resolve) => requestAnimationFrame(resolve));
}

function finalizeCharacterPose() {
	if (!currentVrm || !mixer) {
		return;
	}

	ensureBaseIdlePlaying();

	for (let i = 0; i < 8; i++) {
		mixer.update(1 / 60);
		currentVrm.update(1 / 60);
	}
}

async function warmupScene() {
	setLoadingStep(8, 0);
	setupInitialCameraView();

	if (renderer?.compileAsync) {
		setLoadingStep(8, 0.08);
		await renderer.compileAsync(scene, camera);
	}

	const orbitOffsets = [0, -0.22, 0.22, -0.38, 0.38, 0];
	const framesPerAngle = 4;

	for (let i = 0; i < orbitOffsets.length; i++) {
		setupInitialCameraView();
		cameraOrbitSpherical.theta += orbitOffsets[i];
		cameraOrbitOffset.setFromSpherical(cameraOrbitSpherical);
		camera.position.copy(controls.target).add(cameraOrbitOffset);

		for (let frame = 0; frame < framesPerAngle; frame++) {
			await renderWarmupFrame();
		}

		setLoadingStep(8, 0.12 + (0.82 * (i + 1)) / orbitOffsets.length);
	}

	setupInitialCameraView();
	for (let i = 0; i < 6; i++) {
		await renderWarmupFrame();
	}
	finalizeCharacterPose();
	setLoadingStep(8, 1);
}

function loadShedAsync() {
	return new Promise((resolve, reject) => {
		setLoadingStep(4, 0.02);
		const loader = new GLTFLoader();
		loader.load(
			shedGlbUrl,
			async (gltf) => {
				try {
					const shed = gltf.scene;
					shed.traverse((child) => {
						if (child.isMesh) {
							child.castShadow = true;
							child.receiveShadow = true;
						}
					});
					placeShed(shed, SHED_POSITION.x, SHED_POSITION.z);
					scene.add(shed);
					applyEnvironmentToMaterials(shed);
					tuneShedInteriorMaterials(shed);
					setLoadingStep(4, 0.92);
					await setupShedDoor(shed);
					setLoadingStep(4, 1);
					setLoadingStep(5, 1);
					console.log('Shed loaded at', SHED_POSITION.x, SHED_POSITION.z);
					resolve();
				} catch (error) {
					reject(error);
				}
			},
			(xhr) => applyLoadingProgress(4, xhr),
			reject,
		);
	});
}

async function loadCharacterAsync() {
	setLoadingStep(6, 0.02);
	const modelUrl = 'https://psgx2-yiaaa-aaaam-qba7a-cai.raw.icp0.io/model.vrm';

	await new Promise((resolve, reject) => {
		vrmLoader.load(
			modelUrl,
			async (gltf) => {
				try {
					const vrm = gltf.userData.vrm;
					if (!vrm) {
						reject(new Error('Loaded file is not a valid VRM model.'));
						return;
					}

					VRMUtils.removeUnnecessaryVertices(gltf.scene);
					VRMUtils.combineSkeletons(gltf.scene);
					VRMUtils.combineMorphs(vrm);

					vrm.scene.traverse((child) => {
						child.frustumCulled = false;
						if (child.isMesh) {
							child.castShadow = true;
							child.receiveShadow = true;
							if (child.material) {
								const materials = Array.isArray(child.material) ? child.material : [child.material];
								for (const material of materials) {
									if (material.map) {
										material.map.anisotropy = 16;
									}
								}
							}
						}
					});

					vrm.scene.rotation.y = CHARACTER_SPAWN_FACING_Y;
					vrm.scene.position.set(CHARACTER_SPAWN.x, 0, CHARACTER_SPAWN.z);
					scene.add(vrm.scene);
					currentVrm = vrm;
					applyEnvironmentToMaterials(vrm.scene);
					mixer = new THREE.AnimationMixer(vrm.scene);
					setLoadingStep(6, 1);

					if (gltf.animations.length) {
						setLoadingStep(7, 0.2);
						playEmbeddedAnimations(gltf);
						setLoadingStep(7, 0.55);
						await loadIdleAnimation();
						setLoadingStep(7, 1);
					} else {
						setLoadingStep(7, 0.08);
						await loadLocomotionAnimations();
						setLoadingStep(7, 0.72);
						await loadIdleAnimation();
						setLoadingStep(7, 1);
					}

					finalizeCharacterPose();

					console.log('VRM loaded:', vrm);
					resolve();
				} catch (error) {
					reject(error);
				}
			},
			(xhr) => applyLoadingProgress(6, xhr),
			reject,
		);
	});
}

async function bootstrap() {
	try {
		setLoadingStep(0, 0.05);
		container = document.createElement('div');
		container.className = 'scene-container';
		document.body.appendChild(container);

		camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 60);
		camera.layers.enable(BASEMENT_LIGHT_LAYER);
		camera.layers.enable(SHED_INTERIOR_LIGHT_LAYER);
		camera.layers.enable(SHED_OUTDOOR_LIGHT_LAYER);
		scene = new THREE.Scene();
		scene.fog = new THREE.FogExp2(0xd4ebff, 0.0054);
		setLoadingStep(0, 1);

		setLoadingStep(1, 0.08);
		createSky();
		createGrassPlatform();
		createSurroundingRocks();
		setLoadingStep(1, 1);

		setLoadingStep(2, 0.2);
		setLoadingStep(2, 1);

		setLoadingStep(3, 0.15);
		createDaytimeLighting();
		setLoadingStep(3, 1);

		renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
		renderer.setClearColor(0xdaf0ff, 1);
		renderer.shadowMap.enabled = true;
		renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.08;
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
		renderer.setSize(window.innerWidth, window.innerHeight);
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		setupSceneEnvironment();
		createPostProcessing();
		const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
		applyEnvironmentToMaterials(scene);
		scene.traverse((object) => {
			if (!object.isMesh) {
				return;
			}
			const materials = Array.isArray(object.material) ? object.material : [object.material];
			for (const material of materials) {
				if (material?.map) {
					material.map.anisotropy = maxAnisotropy;
				}
			}
		});
		container.appendChild(renderer.domElement);

		controls = new OrbitControls(camera, renderer.domElement);
		controls.enableDamping = true;
		controls.enablePan = false;
		controls.minDistance = 2.5;
		controls.maxDistance = 12;
		controls.maxPolarAngle = Math.PI * 0.48;
		controls.minPolarAngle = 0.1;
		setupInitialCameraView();
		setupMovementControls();
		window.addEventListener('resize', onWindowResize);

		await loadShedAsync();
		await loadCharacterAsync();
		await warmupScene();
		await finishLoading();
		animate();
	} catch (error) {
		console.error('SimpleEngine failed to load', error);
		if (loadingVm) {
			loadingVm.statusText = 'Failed to load. Refresh to try again.';
		}
	}
}

function createGrassMaps() {
	const size = 1024;
	const colorCanvas = document.createElement('canvas');
	colorCanvas.width = size;
	colorCanvas.height = size;
	const colorCtx = colorCanvas.getContext('2d');
	colorCtx.fillStyle = '#3f6f1f';
	colorCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 22000; i++) {
		const shade = Math.random();
		colorCtx.fillStyle = shade > 0.66 ? '#6db33d' : shade > 0.33 ? '#4f8f28' : '#2f5514';
		colorCtx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 4 + Math.random() * 8);
	}
	for (let i = 0; i < 900; i++) {
		colorCtx.fillStyle = `rgba(20, 40, 10, ${0.08 + Math.random() * 0.12})`;
		colorCtx.beginPath();
		colorCtx.arc(Math.random() * size, Math.random() * size, 4 + Math.random() * 20, 0, Math.PI * 2);
		colorCtx.fill();
	}

	const normalCanvas = document.createElement('canvas');
	normalCanvas.width = size;
	normalCanvas.height = size;
	const normalCtx = normalCanvas.getContext('2d');
	normalCtx.fillStyle = '#8080ff';
	normalCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 16000; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const angle = Math.random() * Math.PI * 2;
		const nx = 128 + Math.cos(angle) * (20 + Math.random() * 35);
		const ny = 128 + Math.sin(angle) * (20 + Math.random() * 35);
		normalCtx.strokeStyle = `rgb(${nx}, ${ny}, 220)`;
		normalCtx.lineWidth = 1 + Math.random() * 1.5;
		normalCtx.beginPath();
		normalCtx.moveTo(x, y);
		normalCtx.lineTo(x + Math.cos(angle) * 6, y + Math.sin(angle) * 6);
		normalCtx.stroke();
	}

	const roughnessCanvas = document.createElement('canvas');
	roughnessCanvas.width = size;
	roughnessCanvas.height = size;
	const roughnessCtx = roughnessCanvas.getContext('2d');
	roughnessCtx.fillStyle = 'rgb(248, 248, 248)';
	roughnessCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 500; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const radius = 20 + Math.random() * 60;
		const gradient = roughnessCtx.createRadialGradient(x, y, 0, x, y, radius);
		gradient.addColorStop(0, 'rgb(210, 210, 210)');
		gradient.addColorStop(1, 'rgb(245, 245, 245)');
		roughnessCtx.fillStyle = gradient;
		roughnessCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
	}

	const makeTexture = (canvas, isColor = true) => {
		const texture = new THREE.CanvasTexture(canvas);
		texture.wrapS = THREE.RepeatWrapping;
		texture.wrapT = THREE.RepeatWrapping;
		texture.repeat.set(14, 14);
		if (isColor) {
			texture.colorSpace = THREE.SRGBColorSpace;
		}
		return texture;
	};

	return {
		colorMap: makeTexture(colorCanvas, true),
		normalMap: makeTexture(normalCanvas, false),
		roughnessMap: makeTexture(roughnessCanvas, false),
	};
}

function createSky() {
	skyUniforms = {
		topColor: { value: new THREE.Color(0x5eb5f7) },
		bottomColor: { value: new THREE.Color(0xc8eaff) },
		horizonColor: { value: new THREE.Color(0xfff4d8) },
		nightTopColor: { value: new THREE.Color(0x060816) },
		nightBottomColor: { value: new THREE.Color(0x101830) },
		nightHorizonColor: { value: new THREE.Color(0x1f2848) },
		sunColor: { value: new THREE.Color(0xfffff0) },
		moonColor: { value: new THREE.Color(0xd8e4ff) },
		sunDirection: { value: sunDirection.clone() },
		moonDirection: { value: moonDirection.clone() },
		uNightMix: { value: 0 },
		uTime: { value: 0 },
	};
	const sky = new THREE.Mesh(
		new THREE.SphereGeometry(22, 64, 32),
		new THREE.ShaderMaterial({
			uniforms: skyUniforms,
			vertexShader: `
				varying vec3 vWorldPosition;
				void main() {
					vec4 worldPosition = modelMatrix * vec4(position, 1.0);
					vWorldPosition = worldPosition.xyz;
					gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
				}
			`,
			fragmentShader: `
				uniform vec3 topColor;
				uniform vec3 bottomColor;
				uniform vec3 horizonColor;
				uniform vec3 nightTopColor;
				uniform vec3 nightBottomColor;
				uniform vec3 nightHorizonColor;
				uniform vec3 sunColor;
				uniform vec3 moonColor;
				uniform vec3 sunDirection;
				uniform vec3 moonDirection;
				uniform float uNightMix;
				uniform float uTime;
				varying vec3 vWorldPosition;
				float hash(vec2 p) {
					return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
				}
				float hash3(vec3 p) {
					return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
				}
				float noise(vec2 p) {
					vec2 i = floor(p);
					vec2 f = fract(p);
					f = f * f * (3.0 - 2.0 * f);
					float a = hash(i);
					float b = hash(i + vec2(1.0, 0.0));
					float c = hash(i + vec2(0.0, 1.0));
					float d = hash(i + vec2(1.0, 1.0));
					return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
				}
				float fbm(vec2 p) {
					float value = 0.0;
					float amp = 0.55;
					for (int i = 0; i < 4; i++) {
						value += amp * noise(p);
						p *= 2.08;
						amp *= 0.52;
					}
					return value;
				}
				float starLayer(vec2 uv, float scale, float threshold, float intensityMul) {
					vec2 s = uv * scale;
					vec2 cell = floor(s);
					vec2 local = fract(s) - 0.5;
					float stars = 0.0;
					for (int j = -1; j <= 1; j++) {
						for (int i = -1; i <= 1; i++) {
							vec2 c = cell + vec2(float(i), float(j));
							float rnd = hash(c);
							if (rnd > threshold) {
								vec2 pos = vec2(hash(c + 1.3), hash(c + 2.7)) - 0.5;
								vec2 gv = local - vec2(float(i), float(j)) - pos * 0.72;
								float dist = length(gv);
								float size = 0.006 + hash(c + 5.1) * 0.016;
								float core = exp(-(dist * dist) / (size * size));
								float spike = exp(-abs(gv.x) / (size * 0.35)) * exp(-abs(gv.y) / (size * 0.35)) * 0.08;
								float mag = pow((rnd - threshold) / (1.0 - threshold), 1.45);
								float twinkle = 0.74 + 0.26 * sin(uTime * (0.65 + rnd * 2.2) + rnd * 17.0);
								stars += (core + spike) * mag * twinkle * intensityMul;
							}
						}
					}
					return stars;
				}
				vec3 galaxyPatch(vec3 dir, vec3 center, vec3 tint, float sharpness, float strength) {
					float alignment = max(dot(dir, normalize(center)), 0.0);
					float core = pow(alignment, sharpness);
					vec2 sampleUv = dir.xz * 9.0 + dir.y * 5.5 + center.xy * 2.0;
					float nebula = fbm(sampleUv) * fbm(sampleUv * 1.9 + 2.4);
					return tint * core * nebula * strength;
				}
				vec3 aurora(vec3 dir, float nightMix) {
					if (nightMix < 0.08 || dir.y < 0.06) {
						return vec3(0.0);
					}
					vec3 horizonDir = normalize(vec3(dir.x, 0.0, dir.z));
					float northFacing = max(dot(horizonDir, vec3(0.0, 0.0, 1.0)), 0.0);
					float northGlow = pow(northFacing, 1.22);
					float skyBand = smoothstep(0.03, 0.58, dir.y) * (1.0 - smoothstep(0.72, 0.96, dir.y));
					float waveA = sin(dir.x * 8.0 + dir.y * 5.5 + uTime * 0.18) * 0.5 + 0.5;
					float waveB = sin(dir.z * 7.0 - dir.y * 10.0 + uTime * 0.14) * 0.5 + 0.5;
					float curtains = fbm(vec2(dir.x * 4.2 + uTime * 0.05, dir.y * 7.0 + dir.z * 2.8));
					float shimmer = fbm(vec2(dir.z * 6.0 - uTime * 0.035, dir.y * 9.0));
					float glow = northGlow * skyBand * curtains * mix(waveA, waveB, 0.45) * (0.55 + shimmer * 0.45);
					vec3 green = vec3(0.18, 0.96, 0.48);
					vec3 teal = vec3(0.12, 0.82, 0.92);
					vec3 violet = vec3(0.62, 0.38, 0.96);
					vec3 color = mix(green, teal, waveA) * 0.62 + violet * waveB * 0.42;
					vec3 auroraSoft = color * glow * nightMix * 0.68;
					vec3 auroraCore = color * pow(glow, 1.18) * nightMix * 0.58;
					vec3 auroraVeil = color * pow(glow, 0.65) * nightMix * 0.26;
					return auroraSoft + auroraCore + auroraVeil;
				}
				float nightCloudCover(vec3 dir) {
					if (dir.y < 0.38) {
						return 0.0;
					}
					float altitudeMask = smoothstep(0.44, 0.94, dir.y);
					vec2 wind = vec2(uTime * 0.032, uTime * 0.016);
					vec2 cloudUv = dir.xz / max(dir.y, 0.62) + wind;
					float layerA = fbm(cloudUv * 1.18 + wind * 0.55);
					float layerB = fbm(cloudUv * 2.05 - vec2(uTime * 0.021, 0.12) + 2.7);
					float layerC = fbm(cloudUv * 0.82 + vec2(-uTime * 0.017, 1.9));
					float density = layerA * 0.44 + layerB * 0.36 + layerC * 0.26;
					return smoothstep(0.34, 0.7, density) * altitudeMask;
				}
				vec3 moonDiskColor(vec3 dir, vec3 moonDir, float nightMix) {
					float moonDot = max(dot(dir, moonDir), 0.0);
					float disc = smoothstep(0.99968, 0.99984, moonDot) * nightMix;
					vec3 moonUp = abs(moonDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
					vec3 moonTangent = normalize(cross(moonUp, moonDir));
					vec3 moonBitangent = cross(moonDir, moonTangent);
					vec2 moonUv = vec2(dot(dir, moonTangent), dot(dir, moonBitangent)) * 24.0;
					float maria = fbm(moonUv) * 0.38 + fbm(moonUv * 2.15 + 1.4) * 0.22;
					float crater = fbm(moonUv * 5.2 + 3.1) * 0.12;
					float limb = pow(moonDot, 0.22);
					float terminator = smoothstep(-0.08, 0.18, moonUv.x);
					float albedo = 0.9 - maria * 0.42 - crater * 0.55;
					albedo *= 0.42 + limb * 0.58;
					albedo *= 0.55 + terminator * 0.45;
					vec3 warmGray = vec3(0.86, 0.84, 0.78);
					vec3 coolGray = vec3(0.72, 0.76, 0.84);
					vec3 tone = mix(coolGray, warmGray, limb);
					return tone * disc * albedo;
				}
				void main() {
					vec3 dir = normalize(vWorldPosition);
					float height = max(dir.y, 0.0);
					float horizon = pow(1.0 - height, 2.2);
					vec3 dayMid = mix(bottomColor, horizonColor, smoothstep(0.0, 0.42, height));
					vec3 daySky = mix(dayMid, topColor, pow(height, 0.62));
					daySky = mix(daySky, horizonColor, horizon * 0.38);
					vec3 nightLower = mix(nightBottomColor, nightHorizonColor, smoothstep(0.0, 0.38, height));
					vec3 nightUpper = mix(nightHorizonColor, nightTopColor, smoothstep(0.22, 1.0, height));
					vec3 nightSky = mix(nightLower, nightUpper, smoothstep(0.08, 0.92, height));
					nightSky = mix(nightSky, nightHorizonColor, horizon * 0.42);
					vec3 sky = mix(daySky, nightSky, uNightMix);
					float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);
					float sunDisk = smoothstep(0.99955, 0.99982, sunDot) * (1.0 - uNightMix);
					float sunHalo = pow(sunDot, 96.0) * 0.18 * (1.0 - uNightMix);
					sky += sunColor * (sunDisk * 0.85 + sunHalo);
					vec3 moonDir = normalize(moonDirection);
					float moonDot = max(dot(dir, moonDir), 0.0);
					float cloudCover = nightCloudCover(dir) * uNightMix;
					vec3 moonSurface = moonDiskColor(dir, moonDir, uNightMix);
					float moonVisibility = 1.0 - cloudCover * 0.88;
					float moonCorona = pow(moonDot, 32.0) * 0.22 * uNightMix * moonVisibility;
					float moonGlow = pow(moonDot, 96.0) * 0.28 * uNightMix * moonVisibility;
					sky += moonSurface * moonVisibility;
					sky += vec3(0.68, 0.74, 0.96) * moonCorona;
					sky += moonColor * moonGlow;
					sky += aurora(dir, uNightMix);
					sky = mix(
						sky,
						vec3(0.58, 0.62, 0.72),
						cloudCover * (0.42 + smoothstep(0.35, 0.9, dir.y) * 0.38)
					);
					if (uNightMix > 0.04 && dir.y > 0.005) {
						vec2 starUv = dir.xz / max(dir.y, 0.08);
						float horizonFade = smoothstep(0.01, 0.32, dir.y);
						float stars = 0.0;
						stars += starLayer(starUv, 118.0, 0.978, 1.0);
						stars += starLayer(starUv, 210.0, 0.986, 0.72);
						stars += starLayer(starUv, 360.0, 0.992, 0.48);
						sky += vec3(0.92, 0.95, 1.0) * stars * uNightMix * horizonFade;
						vec3 galacticPlane = normalize(vec3(0.22, 0.93, 0.16));
						float galBand = exp(-pow(abs(dot(dir, galacticPlane)) * 5.2, 2.0));
						float galNoise = fbm(dir.xz * 7.0 + dir.y * 5.5);
						sky += vec3(0.48, 0.54, 0.82) * galBand * galNoise * uNightMix * horizonFade * 0.28;
						sky += galaxyPatch(dir, vec3(-0.55, 0.45, -0.42), vec3(0.62, 0.48, 0.95), 14.0, 0.16) * uNightMix * horizonFade;
						sky += galaxyPatch(dir, vec3(0.38, 0.62, 0.48), vec3(0.95, 0.55, 0.72), 18.0, 0.11) * uNightMix * horizonFade;
						sky += galaxyPatch(dir, vec3(0.12, 0.78, -0.28), vec3(0.55, 0.72, 1.0), 20.0, 0.09) * uNightMix * horizonFade;
					}
					float n = hash(dir.xz * 120.0 + uTime * 0.015);
					sky += vec3(n * 0.012) * (1.0 - uNightMix * 0.65);
					gl_FragColor = vec4(sky, 1.0);
				}
			`,
			side: THREE.BackSide,
			depthWrite: false,
		}),
	);
	scene.add(sky);
}

function createGrassPlatform() {
	const { colorMap, normalMap, roughnessMap } = createGrassMaps();
	grassUniforms = {
		uTime: { value: 0 },
		uWetness: { value: 0 },
		uShedMaskMin: { value: new THREE.Vector3() },
		uShedMaskMax: { value: new THREE.Vector3() },
		uShedMaskActive: { value: 0 },
	};
	const platformMaterial = new THREE.MeshStandardMaterial({
		map: colorMap,
		normalMap,
		normalScale: new THREE.Vector2(0.38, 0.38),
		roughnessMap,
		roughness: 1,
		metalness: 0.0,
		specularIntensity: 0,
		color: 0xc8d8c0,
	});
	platformMaterial.userData.noEnvMap = true;
	platformMaterial.envMap = null;
	platformMaterial.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = grassUniforms.uTime;
		shader.uniforms.uWetness = grassUniforms.uWetness;
		shader.uniforms.uShedMaskMin = grassUniforms.uShedMaskMin;
		shader.uniforms.uShedMaskMax = grassUniforms.uShedMaskMax;
		shader.uniforms.uShedMaskActive = grassUniforms.uShedMaskActive;
		shader.vertexShader = `varying vec3 vGrassWorldPos;\n${shader.vertexShader}`;
		shader.vertexShader = shader.vertexShader.replace(
			'#include <begin_vertex>',
			`#include <begin_vertex>
			vGrassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
		);
		shader.vertexShader = shader.vertexShader.replace(
			'#include <worldpos_vertex>',
			`#include <worldpos_vertex>
			vGrassWorldPos = worldPosition.xyz;`,
		);
		shader.fragmentShader = `uniform float uTime;
uniform float uWetness;
uniform vec3 uShedMaskMin;
uniform vec3 uShedMaskMax;
uniform float uShedMaskActive;
varying vec3 vGrassWorldPos;
${shader.fragmentShader}`;
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <roughnessmap_fragment>',
			`#include <roughnessmap_fragment>
			roughnessFactor = max(roughnessFactor, 0.97);`,
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <map_fragment>',
			`#include <map_fragment>
			{
				float wetNoise = fract(sin(dot(vMapUv * 140.0, vec2(12.9898, 78.233))) * 43758.5453);
				diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.76, 0.8), uWetness * (0.35 + wetNoise * 0.15));
			}`,
		);
		shader.fragmentShader = shader.fragmentShader.replace(
			'#include <output_fragment>',
			`if (uShedMaskActive > 0.5
				&& vGrassWorldPos.x >= uShedMaskMin.x && vGrassWorldPos.x <= uShedMaskMax.x
				&& vGrassWorldPos.z >= uShedMaskMin.z && vGrassWorldPos.z <= uShedMaskMax.z) {
				discard;
			}
			#include <output_fragment>`,
		);
	};
	platformMaterial.customProgramCacheKey = () => 'grass-platform-shed-mask';
	platformMesh = new THREE.Mesh(
		new THREE.CylinderGeometry(PLATFORM_RADIUS, PLATFORM_RADIUS, 0.18, 160, 1),
		platformMaterial,
	);
	platformMesh.position.y = -0.09;
	platformMesh.receiveShadow = true;
	platformMesh.castShadow = false;
	scene.add(platformMesh);

	const rim = new THREE.Mesh(
		new THREE.TorusGeometry(PLATFORM_RADIUS, 0.045, 12, 160),
		new THREE.MeshStandardMaterial({
			color: 0x3a4a28,
			roughness: 1,
			metalness: 0.0,
			specularIntensity: 0,
		}),
	);
	rim.material.userData.noEnvMap = true;
	rim.rotation.x = Math.PI / 2;
	rim.position.y = -0.015;
	rim.receiveShadow = true;
	scene.add(rim);

	createGrassBlades();
}

function createAsphaltMaps() {
	const size = 2048;
	const colorCanvas = document.createElement('canvas');
	colorCanvas.width = size;
	colorCanvas.height = size;
	const colorCtx = colorCanvas.getContext('2d');
	colorCtx.fillStyle = '#343434';
	colorCtx.fillRect(0, 0, size, size);

	for (let i = 0; i < 48000; i++) {
		const tone = Math.random();
		const gray = tone > 0.72 ? 58 + Math.random() * 22 : tone > 0.38 ? 42 + Math.random() * 18 : 28 + Math.random() * 14;
		colorCtx.fillStyle = `rgb(${gray}, ${gray}, ${gray + (Math.random() * 4 - 2)})`;
		colorCtx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1 + Math.random() * 2);
	}
	for (let i = 0; i < 120; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const w = 40 + Math.random() * 180;
		const h = 8 + Math.random() * 28;
		colorCtx.fillStyle = `rgba(18, 18, 20, ${0.05 + Math.random() * 0.08})`;
		colorCtx.fillRect(x, y, w, h);
	}
	for (let i = 0; i < 36; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const r = 18 + Math.random() * 42;
		const grad = colorCtx.createRadialGradient(x, y, 0, x, y, r);
		grad.addColorStop(0, 'rgba(12, 12, 14, 0.22)');
		grad.addColorStop(1, 'rgba(12, 12, 14, 0)');
		colorCtx.fillStyle = grad;
		colorCtx.beginPath();
		colorCtx.arc(x, y, r, 0, Math.PI * 2);
		colorCtx.fill();
	}

	const normalCanvas = document.createElement('canvas');
	normalCanvas.width = size;
	normalCanvas.height = size;
	const normalCtx = normalCanvas.getContext('2d');
	normalCtx.fillStyle = '#8080ff';
	normalCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 32000; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const angle = Math.random() * Math.PI * 2;
		const nx = 128 + Math.cos(angle) * (18 + Math.random() * 42);
		const ny = 128 + Math.sin(angle) * (18 + Math.random() * 42);
		normalCtx.fillStyle = `rgb(${nx}, ${ny}, 230)`;
		normalCtx.fillRect(x, y, 2, 2);
	}

	const roughnessCanvas = document.createElement('canvas');
	roughnessCanvas.width = size;
	roughnessCanvas.height = size;
	const roughnessCtx = roughnessCanvas.getContext('2d');
	roughnessCtx.fillStyle = 'rgb(210, 210, 210)';
	roughnessCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 24000; i++) {
		const shade = 170 + Math.random() * 70;
		roughnessCtx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
		roughnessCtx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
	}

	const makeTexture = (canvas, isColor = true) => {
		const texture = new THREE.CanvasTexture(canvas);
		texture.wrapS = THREE.RepeatWrapping;
		texture.wrapT = THREE.RepeatWrapping;
		texture.anisotropy = 8;
		if (isColor) {
			texture.colorSpace = THREE.SRGBColorSpace;
		}
		return texture;
	};

	return {
		colorMap: makeTexture(colorCanvas, true),
		normalMap: makeTexture(normalCanvas, false),
		roughnessMap: makeTexture(roughnessCanvas, false),
	};
}

function createAsphaltMaterial(width, depth) {
	const { colorMap, normalMap, roughnessMap } = createAsphaltMaps();
	const repeat = Math.max(width, depth) * 1.15;
	colorMap.repeat.set(repeat, repeat);
	normalMap.repeat.set(repeat, repeat);
	roughnessMap.repeat.set(repeat, repeat);

	const material = new THREE.MeshStandardMaterial({
		map: colorMap,
		normalMap,
		normalScale: new THREE.Vector2(0.85, 0.85),
		roughnessMap,
		roughness: 1,
		metalness: 0,
		specularIntensity: 0,
		color: 0x505050,
	});
	material.userData.noEnvMap = true;
	return material;
}

function createShedGroundPad(shellBox) {
	const pad = 0.38;
	const thickness = 0.02;
	const y = 0.003;
	const material = new THREE.MeshStandardMaterial({
		color: 0x5c5852,
		roughness: 1,
		metalness: 0,
		specularIntensity: 0,
	});
	material.userData.noEnvMap = true;
	const group = new THREE.Group();
	group.name = 'ShedGroundPad';

	const addStrip = (x0, x1, z0, z1) => {
		if (x1 - x0 < 0.05 || z1 - z0 < 0.05) {
			return;
		}
		const mesh = new THREE.Mesh(
			new THREE.BoxGeometry(x1 - x0, thickness, z1 - z0),
			material,
		);
		mesh.position.set((x0 + x1) * 0.5, y - thickness * 0.5, (z0 + z1) * 0.5);
		mesh.receiveShadow = true;
		mesh.layers.enable(SHED_OUTDOOR_LIGHT_LAYER);
		group.add(mesh);
		cullGrassBladesInRegion(x0, x1, z0, z1, 0.12);
	};

	const sx0 = shellBox.min.x;
	const sx1 = shellBox.max.x;
	const sz0 = shellBox.min.z;
	const sz1 = shellBox.max.z;

	addStrip(sx0 - pad, sx0, sz0 - pad, sz1 + pad);
	addStrip(sx0 - pad, sx1 + pad, sz0 - pad, sz0);
	addStrip(sx0 - pad, sx1 + pad, sz1, sz1 + pad);

	scene.add(group);
	if (scene.environment) {
		applyEnvironmentToMaterials(group);
	}
}

function createAsphaltDriveway(shellBox) {
	const width = 2.9;
	const gapFromShed = 0.45;
	const apronNorth = 0.7;
	const x0 = shellBox.max.x + gapFromShed;
	const x1 = x0 + width;
	const z0 = shellBox.min.z;
	const z1 = shellBox.max.z + apronNorth;
	const sizeX = x1 - x0;
	const sizeZ = z1 - z0;
	const centerX = (x0 + x1) * 0.5;
	const centerZ = (z0 + z1) * 0.5;
	const slabHeight = 0.05;
	const yTop = 0.022;
	const yBottom = yTop - slabHeight;

	drivewayState.active = true;
	drivewayState.min.set(x0, yBottom, z0);
	drivewayState.max.set(x1, yTop, z1);

	const group = new THREE.Group();
	group.name = 'AsphaltDriveway';

	const asphaltMaterial = createAsphaltMaterial(sizeX, sizeZ);
	const slab = new THREE.Mesh(new THREE.BoxGeometry(sizeX, slabHeight, sizeZ), asphaltMaterial);
	slab.layers.enable(SHED_OUTDOOR_LIGHT_LAYER);
	slab.position.set(centerX, yBottom + slabHeight * 0.5, centerZ);
	slab.receiveShadow = true;
	slab.castShadow = false;
	group.add(slab);

	scene.add(group);
	drivewayState.group = group;
	if (scene.environment) {
		applyEnvironmentToMaterials(group);
	}

	addSceneBoxCollider(
		new THREE.Vector3(x0, yTop - 0.04, z0),
		new THREE.Vector3(x1, yTop + 0.02, z1),
		true,
	);

	cullGrassBladesInRegion(x0, x1, z0, z1, 0.1);

	return { x0, x1, z0, z1, centerX, centerZ, surfaceY: yTop };
}

function cullGrassBladesInRegion(minX, maxX, minZ, maxZ, pad = 0.12) {
	if (!grassBlades) {
		return;
	}
	const dummy = new THREE.Object3D();
	const matrix = new THREE.Matrix4();
	const position = new THREE.Vector3();
	dummy.position.set(0, -100, 0);
	dummy.scale.setScalar(0);
	dummy.updateMatrix();

	for (let i = 0; i < grassBlades.count; i++) {
		grassBlades.getMatrixAt(i, matrix);
		position.setFromMatrixPosition(matrix);
		if (
			position.x >= minX - pad
			&& position.x <= maxX + pad
			&& position.z >= minZ - pad
			&& position.z <= maxZ + pad
		) {
			grassBlades.setMatrixAt(i, dummy.matrix);
		}
	}
	grassBlades.instanceMatrix.needsUpdate = true;
}

function createGrassBladeTexture() {
	const canvas = document.createElement('canvas');
	canvas.width = 64;
	canvas.height = 128;
	const ctx = canvas.getContext('2d');
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	const grad = ctx.createLinearGradient(32, 128, 32, 0);
	grad.addColorStop(0, 'rgba(28, 52, 16, 0)');
	grad.addColorStop(0.12, 'rgba(38, 72, 22, 0.95)');
	grad.addColorStop(0.55, 'rgba(72, 132, 42, 1)');
	grad.addColorStop(1, 'rgba(110, 168, 58, 0)');
	ctx.fillStyle = grad;
	ctx.beginPath();
	ctx.moveTo(32, 126);
	ctx.bezierCurveTo(24, 88, 26, 42, 32, 2);
	ctx.bezierCurveTo(38, 42, 40, 88, 32, 126);
	ctx.fill();
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	return texture;
}

function createGrassBladeGeometry() {
	const width = 0.055;
	const height = 0.36;
	const bladeA = new THREE.PlaneGeometry(width, height);
	bladeA.translate(0, height * 0.5, 0);
	const bladeB = new THREE.PlaneGeometry(width, height);
	bladeB.rotateY(Math.PI / 2);
	bladeB.translate(0, height * 0.5, 0);
	return mergeGeometries([bladeA, bladeB]);
}

function isGrassBladeExcluded(x, z) {
	if (grassUniforms?.uShedMaskActive.value > 0.5) {
		if (
			x >= grassUniforms.uShedMaskMin.value.x
			&& x <= grassUniforms.uShedMaskMax.value.x
			&& z >= grassUniforms.uShedMaskMin.value.z
			&& z <= grassUniforms.uShedMaskMax.value.z
		) {
			return true;
		}
	}
	if (drivewayState.active) {
		const pad = 0.12;
		if (
			x >= drivewayState.min.x - pad
			&& x <= drivewayState.max.x + pad
			&& z >= drivewayState.min.z - pad
			&& z <= drivewayState.max.z + pad
		) {
			return true;
		}
	}
	return (
		Math.abs(x - SHED_POSITION.x) < 2.6
		&& Math.abs(z - SHED_POSITION.z) < 2.6
		&& !drivewayState.active
	);
}

function createGrassBlades() {
	const bladeTexture = createGrassBladeTexture();
	const bladeGeometry = createGrassBladeGeometry();
	const bladeMaterial = new THREE.MeshStandardMaterial({
		map: bladeTexture,
		alphaMap: bladeTexture,
		color: 0xa8d86c,
		transparent: true,
		alphaTest: 0.38,
		side: THREE.DoubleSide,
		depthWrite: true,
		roughness: 1,
		metalness: 0.0,
		specularIntensity: 0,
	});
	bladeMaterial.userData.noEnvMap = true;
	bladeMaterial.envMap = null;
	bladeMaterial.envMapIntensity = 0;
	bladeMaterial.onBeforeCompile = (shader) => {
		shader.uniforms.uTime = grassUniforms.uTime;
		shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`;
		shader.vertexShader = shader.vertexShader.replace(
			'#include <begin_vertex>',
			`#include <begin_vertex>
			float bladeWind = transformed.y / 0.36;
			float windX = sin(uTime * 1.35 + transformed.x * 4.0 + transformed.z * 3.0) * 0.055 * bladeWind;
			float windZ = cos(uTime * 1.05 + transformed.z * 3.5 + transformed.x * 2.0) * 0.04 * bladeWind;
			transformed.x += windX;
			transformed.z += windZ;`,
		);
	};
	bladeMaterial.customProgramCacheKey = () => 'grass-blade-wind';

	const grassRadius = PLATFORM_RADIUS - 0.55;
	const targetCount = Math.round(Math.PI * grassRadius * grassRadius * 64);
	const radius = grassRadius;
	grassBlades = new THREE.InstancedMesh(bladeGeometry, bladeMaterial, targetCount);
	grassBlades.frustumCulled = false;
	grassBlades.castShadow = false;
	grassBlades.receiveShadow = false;

	const dummy = new THREE.Object3D();
	let placed = 0;
	let attempts = 0;
	while (placed < targetCount && attempts < targetCount * 5) {
		attempts += 1;
		const r = Math.sqrt(Math.random()) * radius;
		const angle = Math.random() * Math.PI * 2;
		const x = Math.cos(angle) * r;
		const z = Math.sin(angle) * r;
		if (isGrassBladeExcluded(x, z)) {
			continue;
		}
		dummy.position.set(x, 0, z);
		dummy.rotation.y = Math.random() * Math.PI;
		const scale = 0.58 + Math.random() * 0.48;
		dummy.scale.set(scale, scale * (0.78 + Math.random() * 0.28), scale);
		dummy.updateMatrix();
		grassBlades.setMatrixAt(placed, dummy.matrix);
		placed += 1;
	}
	grassBlades.count = placed;
	grassBlades.instanceMatrix.needsUpdate = true;
	scene.add(grassBlades);
}

function cullGrassBladesInShed(shellBox) {
	if (!grassBlades) {
		return;
	}
	const pad = 0.35;
	const minX = shellBox.min.x - pad;
	const maxX = shellBox.max.x + pad;
	const minZ = shellBox.min.z - pad;
	const maxZ = shellBox.max.z + pad;
	const dummy = new THREE.Object3D();
	const matrix = new THREE.Matrix4();
	const position = new THREE.Vector3();
	dummy.position.set(0, -100, 0);
	dummy.scale.setScalar(0);
	dummy.updateMatrix();

	for (let i = 0; i < grassBlades.count; i++) {
		grassBlades.getMatrixAt(i, matrix);
		position.setFromMatrixPosition(matrix);
		if (position.x >= minX && position.x <= maxX && position.z >= minZ && position.z <= maxZ) {
			grassBlades.setMatrixAt(i, dummy.matrix);
		}
	}
	grassBlades.instanceMatrix.needsUpdate = true;
}

function createSeededRandom(seed) {
	let state = seed % 2147483647;
	if (state <= 0) {
		state += 2147483646;
	}
	return () => {
		state = (state * 16807) % 2147483647;
		return (state - 1) / 2147483646;
	};
}

function rockHash(x, y, z) {
	const value = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
	return value - Math.floor(value);
}

function rockNoise(x, y, z) {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const iz = Math.floor(z);
	const fx = x - ix;
	const fy = y - iy;
	const fz = z - iz;
	const ux = fx * fx * (3 - 2 * fx);
	const uy = fy * fy * (3 - 2 * fy);
	const uz = fz * fz * (3 - 2 * fz);

	const lerp = (a, b, t) => a + (b - a) * t;
	const a = lerp(
		rockHash(ix, iy, iz),
		rockHash(ix + 1, iy, iz),
		ux,
	);
	const b = lerp(
		rockHash(ix, iy + 1, iz),
		rockHash(ix + 1, iy + 1, iz),
		ux,
	);
	const c = lerp(
		rockHash(ix, iy, iz + 1),
		rockHash(ix + 1, iy, iz + 1),
		ux,
	);
	const d = lerp(
		rockHash(ix, iy + 1, iz + 1),
		rockHash(ix + 1, iy + 1, iz + 1),
		ux,
	);
	return lerp(lerp(a, b, uy), lerp(c, d, uy), uz);
}

function layeredRockNoise(x, y, z) {
	return (
		rockNoise(x, y, z) * 0.55
		+ rockNoise(x * 2.1, y * 2.1, z * 2.1) * 0.28
		+ rockNoise(x * 4.3, y * 4.3, z * 4.3) * 0.12
		+ rockNoise(x * 8.7, y * 8.7, z * 8.7) * 0.05
	);
}

function curvatureNoise4D(x, y, z, w) {
	return (
		rockNoise(x, y, z) * 0.34
		+ rockNoise(x + w, y - w * 0.62, z + w * 0.48) * 0.28
		+ rockNoise(x * 0.55 + w, y * 0.55, z * 0.55 - w * 0.7) * 0.22
		+ rockNoise(x * 1.6 + w * 1.1, y * 1.4, z * 1.6 - w * 0.9) * 0.16
	);
}

function createRockSurfaceMaps() {
	const size = 1024;
	const colorCanvas = document.createElement('canvas');
	colorCanvas.width = size;
	colorCanvas.height = size;
	const colorCtx = colorCanvas.getContext('2d');
	colorCtx.fillStyle = '#6a6660';
	colorCtx.fillRect(0, 0, size, size);

	for (let y = 0; y < size; y += 1) {
		for (let x = 0; x < size; x += 1) {
			const n = layeredRockNoise(x * 0.022, y * 0.022, 0.4);
			const grain = layeredRockNoise(x * 0.11, y * 0.11, 1.7);
			const fine = layeredRockNoise(x * 0.28, y * 0.28, 2.9);
			const tone = 82 + n * 58 + grain * 26 + fine * 14;
			const warm = 5 + grain * 12;
			colorCtx.fillStyle = `rgb(${tone + warm}, ${tone + 1}, ${tone - 6})`;
			colorCtx.fillRect(x, y, 1, 1);
		}
	}

	for (let i = 0; i < 2800; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const radius = 1 + Math.random() * 5;
		const shade = 70 + Math.random() * 60;
		colorCtx.fillStyle = `rgba(${shade + 8}, ${shade + 4}, ${shade}, ${0.12 + Math.random() * 0.2})`;
		colorCtx.beginPath();
		colorCtx.arc(x, y, radius, 0, Math.PI * 2);
		colorCtx.fill();
	}

	for (let i = 0; i < 420; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const radius = 8 + Math.random() * 28;
		const gradient = colorCtx.createRadialGradient(x, y, 0, x, y, radius);
		gradient.addColorStop(0, 'rgba(28, 42, 18, 0.55)');
		gradient.addColorStop(1, 'rgba(28, 42, 18, 0)');
		colorCtx.fillStyle = gradient;
		colorCtx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
	}

	for (let i = 0; i < 140; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const angle = Math.random() * Math.PI * 2;
		const length = 30 + Math.random() * 120;
		colorCtx.strokeStyle = `rgba(28, 24, 20, ${0.15 + Math.random() * 0.25})`;
		colorCtx.lineWidth = 0.6 + Math.random() * 1.8;
		colorCtx.beginPath();
		colorCtx.moveTo(x, y);
		colorCtx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
		colorCtx.stroke();
	}

	const normalCanvas = document.createElement('canvas');
	normalCanvas.width = size;
	normalCanvas.height = size;
	const normalCtx = normalCanvas.getContext('2d');
	normalCtx.fillStyle = '#8080ff';
	normalCtx.fillRect(0, 0, size, size);
	for (let i = 0; i < 34000; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const angle = Math.random() * Math.PI * 2;
		const nx = 128 + Math.cos(angle) * (18 + Math.random() * 62);
		const ny = 128 + Math.sin(angle) * (18 + Math.random() * 62);
		normalCtx.strokeStyle = `rgb(${nx}, ${ny}, ${205 + Math.random() * 40})`;
		normalCtx.lineWidth = 0.5 + Math.random() * 1.8;
		normalCtx.beginPath();
		normalCtx.moveTo(x, y);
		normalCtx.lineTo(x + Math.cos(angle) * (4 + Math.random() * 10), y + Math.sin(angle) * (4 + Math.random() * 10));
		normalCtx.stroke();
	}
	for (let i = 0; i < 6000; i++) {
		const x = Math.random() * size;
		const y = Math.random() * size;
		const radius = 2 + Math.random() * 8;
		const nx = 110 + Math.random() * 40;
		const ny = 110 + Math.random() * 40;
		normalCtx.fillStyle = `rgb(${nx}, ${ny}, ${180 + Math.random() * 60})`;
		normalCtx.beginPath();
		normalCtx.arc(x, y, radius, 0, Math.PI * 2);
		normalCtx.fill();
	}

	const roughnessCanvas = document.createElement('canvas');
	roughnessCanvas.width = size;
	roughnessCanvas.height = size;
	const roughnessCtx = roughnessCanvas.getContext('2d');
	roughnessCtx.fillStyle = 'rgb(200, 200, 200)';
	roughnessCtx.fillRect(0, 0, size, size);
	for (let y = 0; y < size; y += 3) {
		for (let x = 0; x < size; x += 3) {
			const wet = layeredRockNoise(x * 0.03, y * 0.03, 2.1);
			const grain = layeredRockNoise(x * 0.11, y * 0.11, 4.4);
			const value = 150 + grain * 55 - wet * 70;
			roughnessCtx.fillStyle = `rgb(${value}, ${value}, ${value})`;
			roughnessCtx.fillRect(x, y, 3, 3);
		}
	}

	const makeTexture = (canvas, isColor = true) => {
		const texture = new THREE.CanvasTexture(canvas);
		texture.wrapS = THREE.RepeatWrapping;
		texture.wrapT = THREE.RepeatWrapping;
		texture.anisotropy = 16;
		texture.minFilter = THREE.LinearMipmapLinearFilter;
		texture.magFilter = THREE.LinearFilter;
		texture.generateMipmaps = true;
		if (isColor) {
			texture.colorSpace = THREE.SRGBColorSpace;
		}
		return texture;
	};

	return {
		colorMap: makeTexture(colorCanvas, true),
		normalMap: makeTexture(normalCanvas, false),
		roughnessMap: makeTexture(roughnessCanvas, false),
	};
}

function createMountainMaterial() {
	const { colorMap, normalMap, roughnessMap } = createRockSurfaceMaps();
	const material = new THREE.MeshPhysicalMaterial({
		map: colorMap,
		normalMap,
		roughnessMap,
		roughness: 0.92,
		metalness: 0.02,
		color: 0xa8a098,
		clearcoat: 0,
		clearcoatRoughness: 1,
	});
	material.userData.envMapIntensity = 0.06;

	material.onBeforeCompile = (shader) => {
		shader.uniforms.uRockScale = { value: 0.34 };
		shader.uniforms.uTime = rockUniforms.uTime;
		shader.uniforms.uWetness = rockUniforms.uWetness;
		shader.uniforms.uSunDirection = rockUniforms.uSunDirection;
		shader.uniforms.uSunColor = rockUniforms.uSunColor;

		shader.vertexShader = shader.vertexShader
			.replace(
				'#include <common>',
				`#include <common>
				varying vec3 vRockWorldPos;
				varying vec3 vRockWorldNormal;`,
			)
			.replace(
				'#include <defaultnormal_vertex>',
				`#include <defaultnormal_vertex>
				vRockWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
			)
			.replace(
				'#include <worldpos_vertex>',
				`#include <worldpos_vertex>
				vRockWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
			);

		shader.fragmentShader = shader.fragmentShader
			.replace(
				'#include <common>',
				`#include <common>
				varying vec3 vRockWorldPos;
				varying vec3 vRockWorldNormal;
				uniform float uRockScale;
				uniform float uTime;
				uniform float uWetness;
				uniform vec3 uSunDirection;
				uniform vec3 uSunColor;

				vec3 rockBlendWeights(vec3 n) {
					vec3 w = abs(n);
					w = max(w, vec3(0.0001));
					return w / (w.x + w.y + w.z);
				}

				vec4 sampleRockTriplanar(sampler2D tex, vec3 pos, vec3 n) {
					vec3 w = rockBlendWeights(n);
					vec4 sx = texture2D(tex, pos.yz * uRockScale);
					vec4 sy = texture2D(tex, pos.xz * uRockScale);
					vec4 sz = texture2D(tex, pos.xy * uRockScale);
					return sx * w.x + sy * w.y + sz * w.z;
				}

				float sampleRockRoughnessTriplanar(sampler2D tex, vec3 pos, vec3 n) {
					vec3 w = rockBlendWeights(n);
					float sx = texture2D(tex, pos.yz * uRockScale).r;
					float sy = texture2D(tex, pos.xz * uRockScale).r;
					float sz = texture2D(tex, pos.xy * uRockScale).r;
					return sx * w.x + sy * w.y + sz * w.z;
				}

				vec3 sampleRockNormalTriplanar(sampler2D tex, vec3 pos, vec3 n) {
					vec3 w = rockBlendWeights(n);
					vec3 nx = texture2D(tex, pos.yz * uRockScale).xyz * 2.0 - 1.0;
					vec3 ny = texture2D(tex, pos.xz * uRockScale).xyz * 2.0 - 1.0;
					vec3 nz = texture2D(tex, pos.xy * uRockScale).xyz * 2.0 - 1.0;
					nx = vec3(1.0, nx.x, nx.y);
					ny = vec3(ny.x, 1.0, ny.y);
					nz = vec3(nz.x, nz.y, 1.0);
					return normalize(nx * w.x + ny * w.y + nz * w.z);
				}`,
			)
			.replace(
				'#include <map_fragment>',
				`#ifdef USE_MAP
					vec4 texelColor = sampleRockTriplanar(map, vRockWorldPos, normalize(vRockWorldNormal));
					diffuseColor *= texelColor;
					float cavity = 1.0 - sampleRockTriplanar(map, vRockWorldPos * 1.35 + vec3(0.17), normalize(vRockWorldNormal)).g * 0.22;
					diffuseColor.rgb *= mix(0.78, 1.0, cavity);
					float wetNoise = fract(sin(dot(vRockWorldPos.xz * 18.0, vec2(12.9898, 78.233))) * 43758.5453);
					float wetMask = uWetness * (0.72 + wetNoise * 0.28);
					diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.58, 0.64, 0.72), wetMask * 0.28);
				#endif`,
			)
			.replace(
				'#include <normal_fragment_maps>',
				`#ifdef USE_NORMALMAP
					vec3 rockMapNormal = sampleRockNormalTriplanar(normalMap, vRockWorldPos, normalize(vRockWorldNormal));
					float topFacing = smoothstep(0.35, 0.82, normalize(vRockWorldNormal).y);
					normal = normalize(normal + rockMapNormal * mix(0.72, 0.58, topFacing));
				#endif
				#ifdef USE_BUMPMAP
					#include <bumpmap_pars_fragment>
				#endif`,
			)
			.replace(
				'#include <roughnessmap_fragment>',
				`#ifdef USE_ROUGHNESSMAP
					float roughnessFactor = sampleRockRoughnessTriplanar(roughnessMap, vRockWorldPos, normalize(vRockWorldNormal));
				#endif
				roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.72, uWetness);`,
			);
	};

	return material;
}

function createRockMaterial(textureRepeat = 4) {
	const { colorMap, normalMap, roughnessMap } = createRockSurfaceMaps();
	colorMap.repeat.set(textureRepeat, textureRepeat);
	normalMap.repeat.set(textureRepeat, textureRepeat);
	roughnessMap.repeat.set(textureRepeat, textureRepeat);
	return new THREE.MeshPhysicalMaterial({
		map: colorMap,
		normalMap,
		normalScale: new THREE.Vector2(1.35, 1.35),
		roughnessMap,
		roughness: 0.94,
		metalness: 0.02,
		color: 0xb8b4ac,
		clearcoat: 0,
		clearcoatRoughness: 1,
	});
}

function radialBarrierProfile(radialT) {
	if (radialT <= 0) {
		return 0;
	}

	const ridge = Math.exp(-Math.pow((radialT - 0.38) / 0.18, 2));
	const outerFade = 1 - THREE.MathUtils.smoothstep(0.62, 0.96, radialT);
	return Math.max(ridge * outerFade, radialT > 0.035 ? 1 : radialT / 0.035);
}

function displaceMountainDetail(geometry, maxHeight, seed, strength = 1) {
	const position = geometry.attributes.position;
	const normal = geometry.attributes.normal;
	const w = seed * 0.041 + 17.3;

	for (let i = 0; i < position.count; i++) {
		const py = position.getY(i);
		if (py < 0.001) {
			continue;
		}

		const px = position.getX(i);
		const pz = position.getZ(i);
		const ny = normal.getY(i);
		const heightNorm = py / maxHeight;
		const heightMix = 0.25 + heightNorm * 0.75;
		const topFacing = THREE.MathUtils.smoothstep(0.28, 0.72, ny);
		const cliffFacing = 1 - topFacing;

		const macro = layeredRockNoise(px * 2.4 + seed, pz * 2.4 + seed, seed) - 0.5;
		const fine = layeredRockNoise(px * 6.5 + seed, pz * 6.5 + seed, seed + 2) - 0.5;
		const topFine = layeredRockNoise(px * 12 + seed, pz * 12 + seed, seed + 5) - 0.5;
		const topMicro = layeredRockNoise(px * 19 + seed, py * 10 + seed, pz * 19 + seed) - 0.5;
		const bulge = curvatureNoise4D(px * 1.1, py * 0.7, pz * 1.1, w) - 0.5;

		const cliffDisp = strength * (macro * 0.07 + fine * 0.032) * heightMix * cliffFacing;
		const topDisp = strength * (
			bulge * 0.038
			+ topFine * 0.042
			+ fine * 0.022
			+ topMicro * 0.018
		) * topFacing * heightMix;
		const disp = cliffDisp + topDisp;

		position.setXYZ(
			i,
			px + normal.getX(i) * disp,
			py + normal.getY(i) * disp,
			pz + normal.getZ(i) * disp,
		);
	}

	geometry.computeVertexNormals();
}

function computeMountainHeightAt(dist, angle, innerRadius, radialDepth, maxHeight, seed) {
	const radialT = THREE.MathUtils.clamp((dist - innerRadius) / radialDepth, 0, 1);
	const barrier = radialBarrierProfile(radialT);
	if (barrier <= 0) {
		return 0;
	}

	const w = seed * 0.037 + radialT * 2.8;
	const peakCount = 12;
	let angularHeight = 0;
	for (let p = 0; p < peakCount; p++) {
		const peakAngle = (p / peakCount) * Math.PI * 2
			+ layeredRockNoise(p * 0.7, seed, 0.2) * 0.35;
		const peakStrength = 0.34 + layeredRockNoise(p * 1.3, seed, 0.8) * 0.38;
		const angularWidth = 0.24 + layeredRockNoise(p * 2.1, seed, 1.4) * 0.14;
		let angleDiff = angle - peakAngle;
		angleDiff = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
		angularHeight += peakStrength * Math.exp(-(angleDiff * angleDiff) / (angularWidth * angularWidth));
	}

	const rolling = 0.91 + 0.09 * Math.sin(angle * 3 + seed * 0.03)
		+ 0.05 * Math.sin(angle * 6 - seed * 0.02);
	const macro = layeredRockNoise(
		Math.cos(angle) * 2.0 + seed,
		Math.sin(angle) * 2.0 + seed,
		radialT * 2.5,
	) - 0.5;
	const dome = curvatureNoise4D(
		Math.cos(angle) * 1.5 + seed,
		radialT * 1.8,
		Math.sin(angle) * 1.5 + seed,
		w + 4.1,
	);

	const peakMix = THREE.MathUtils.clamp(0.74 + angularHeight * 0.22, 0.82, 1.08);
	let height = maxHeight * barrier * peakMix * rolling;
	height += maxHeight * barrier * macro * 0.07;
	height += maxHeight * barrier * (dome - 0.5) * 0.1;

	const normalized = height / maxHeight;
	if (normalized > 0.38) {
		const topMask = Math.pow((normalized - 0.38) / 0.62, 1.15);
		const crag = layeredRockNoise(
			Math.cos(angle) * dist * 0.75 + seed,
			Math.sin(angle) * dist * 0.75 + seed,
			seed * 0.09,
		) - 0.5;
		const cragFine = layeredRockNoise(
			Math.cos(angle) * dist * 1.35 + seed,
			Math.sin(angle) * dist * 1.35 + seed,
			seed * 0.13,
		) - 0.5;
		const cragMicro = layeredRockNoise(
			Math.cos(angle) * dist * 2.4 + seed,
			Math.sin(angle) * dist * 2.4 + seed,
			seed * 0.19,
		) - 0.5;
		height += maxHeight * topMask * (Math.max(0, crag) * 0.11 + Math.max(0, cragFine) * 0.07);
		height += maxHeight * topMask * (Math.abs(cragFine) * 0.06 + Math.abs(cragMicro) * 0.04);
	}

	return Math.max(0, height);
}

function applyMountainCurvature(heights, radialRows, angularCols, maxHeight) {
	const source = heights.slice();
	for (let pass = 0; pass < 2; pass++) {
		for (let r = 1; r < radialRows - 1; r++) {
			for (let c = 0; c < angularCols; c++) {
				const idx = r * angularCols + c;
				const normalized = source[idx] / maxHeight;
				if (normalized < 0.22 || normalized > 0.72) {
					continue;
				}
				const cPrev = c === 0 ? angularCols - 1 : c - 1;
				const cNext = c === angularCols - 1 ? 0 : c + 1;
				const avg = (
					source[idx - angularCols]
					+ source[idx + angularCols]
					+ source[r * angularCols + cPrev]
					+ source[r * angularCols + cNext]
					+ source[idx] * 2
				) / 6;
				const blend = THREE.MathUtils.smoothstep(0.28, 0.68, normalized) * 0.34;
				heights[idx] = THREE.MathUtils.lerp(source[idx], avg, blend);
			}
		}
		source.set(heights);
	}
}

function compressMountainSummits(heights, radialRows, angularCols, maxHeight) {
	for (let r = 0; r < radialRows; r++) {
		for (let c = 0; c < angularCols; c++) {
			const idx = r * angularCols + c;
			const normalized = heights[idx] / maxHeight;
			if (normalized > 0.82) {
				heights[idx] = maxHeight * (0.82 + (normalized - 0.82) * 0.55);
			}
		}
	}
}

function sampleOutwardBump(radialT, angle, dist, seed) {
	if (radialT < 0.48) {
		return 0;
	}
	const falloff = THREE.MathUtils.smoothstep(0.48, 0.82, radialT);
	return falloff * MOUNTAIN_OUTER_BUMP * (
		0.45
		+ layeredRockNoise(Math.cos(angle) * 3.2 + seed, Math.sin(angle) * 3.2 + seed, dist * 0.08) * 0.55
	);
}

function pushMountainQuad(verts, idxs, a, b, c, d) {
	const base = verts.length / 3;
	verts.push(...a, ...b, ...c, ...d);
	idxs.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function buildVolumetricMountainSegment(
	innerRadius,
	radialDepth,
	maxHeight,
	seed,
	thetaStart,
	thetaLength,
) {
	const thetaSegments = 12;
	const radialSegments = 38;
	const angularCols = thetaSegments + 1;
	const radialRows = radialSegments + 1;
	const outerRadius = innerRadius + radialDepth;
	const heights = new Float32Array(radialRows * angularCols);
	const bumps = new Float32Array(radialRows * angularCols);

	for (let r = 0; r < radialRows; r++) {
		const radialT = r / radialSegments;
		const dist = innerRadius + radialT * radialDepth;
		for (let c = 0; c < angularCols; c++) {
			const angle = thetaStart + (c / thetaSegments) * thetaLength;
			const idx = r * angularCols + c;
			heights[idx] = computeMountainHeightAt(dist, angle, innerRadius, radialDepth, maxHeight, seed);
			bumps[idx] = sampleOutwardBump(radialT, angle, dist, seed);
		}
	}

	for (let c = 0; c < angularCols; c++) {
		heights[c] = 0;
	}

	for (let c = 0; c < angularCols; c++) {
		const cliffIdx = angularCols + c;
		heights[cliffIdx] = Math.max(heights[cliffIdx], maxHeight * 0.38);
	}

	const ridgeRow = Math.floor(radialRows * 0.56);
	for (let r = 1; r <= ridgeRow; r++) {
		for (let c = 0; c < angularCols; c++) {
			const idx = r * angularCols + c;
			const innerIdx = (r - 1) * angularCols + c;
			heights[idx] = Math.max(heights[idx], heights[innerIdx]);
		}
	}
	for (let r = ridgeRow + 1; r < radialRows; r++) {
		for (let c = 0; c < angularCols; c++) {
			const idx = r * angularCols + c;
			const innerIdx = (r - 1) * angularCols + c;
			heights[idx] = Math.min(heights[idx], heights[innerIdx]);
		}
	}

	applyMountainCurvature(heights, radialRows, angularCols, maxHeight);
	compressMountainSummits(heights, radialRows, angularCols, maxHeight);

	const posAt = (r, c, yOverride = null) => {
		const radialT = r / radialSegments;
		const radius = innerRadius + radialT * radialDepth + bumps[r * angularCols + c];
		const angle = thetaStart + (c / thetaSegments) * thetaLength;
		const y = yOverride !== null ? yOverride : heights[r * angularCols + c];
		return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
	};

	const verts = [];
	const idxs = [];

	for (let r = 0; r < radialSegments; r++) {
		for (let c = 0; c < thetaSegments; c++) {
			pushMountainQuad(
				verts,
				idxs,
				posAt(r, c),
				posAt(r, c + 1),
				posAt(r + 1, c + 1),
				posAt(r + 1, c),
			);
		}
	}

	for (let c = 0; c < thetaSegments; c++) {
		const angle0 = thetaStart + (c / thetaSegments) * thetaLength;
		const angle1 = thetaStart + ((c + 1) / thetaSegments) * thetaLength;
		const h0 = heights[angularCols + c];
		const h1 = heights[angularCols + c + 1];
		pushMountainQuad(
			verts,
			idxs,
			[Math.cos(angle0) * innerRadius, 0, Math.sin(angle0) * innerRadius],
			[Math.cos(angle1) * innerRadius, 0, Math.sin(angle1) * innerRadius],
			[Math.cos(angle1) * innerRadius, h1, Math.sin(angle1) * innerRadius],
			[Math.cos(angle0) * innerRadius, h0, Math.sin(angle0) * innerRadius],
		);
	}

	for (let c = 0; c < thetaSegments; c++) {
		const angle0 = thetaStart + (c / thetaSegments) * thetaLength;
		const angle1 = thetaStart + ((c + 1) / thetaSegments) * thetaLength;
		const h0 = heights[(radialRows - 1) * angularCols + c];
		const h1 = heights[(radialRows - 1) * angularCols + c + 1];
		const bump0 = bumps[(radialRows - 1) * angularCols + c];
		const bump1 = bumps[(radialRows - 1) * angularCols + c + 1];
		const r0 = outerRadius + bump0;
		const r1 = outerRadius + bump1;
		pushMountainQuad(
			verts,
			idxs,
			[Math.cos(angle1) * r1, 0, Math.sin(angle1) * r1],
			[Math.cos(angle0) * r0, 0, Math.sin(angle0) * r0],
			[Math.cos(angle0) * r0, h0, Math.sin(angle0) * r0],
			[Math.cos(angle1) * r1, h1, Math.sin(angle1) * r1],
		);
	}

	for (let r = 0; r < radialSegments; r++) {
		for (let c = 0; c < thetaSegments; c++) {
			pushMountainQuad(
				verts,
				idxs,
				posAt(r, c, 0),
				posAt(r + 1, c, 0),
				posAt(r + 1, c + 1, 0),
				posAt(r, c + 1, 0),
			);
		}
	}

	const fillRows = Math.floor(radialSegments * 0.58);
	for (let r = 0; r < fillRows; r++) {
		for (let c = 0; c < thetaSegments; c++) {
			const innerA0 = thetaStart + (c / thetaSegments) * thetaLength;
			const innerA1 = thetaStart + ((c + 1) / thetaSegments) * thetaLength;
			const outer0 = posAt(r, c);
			const outer1 = posAt(r, c + 1);
			const inner0 = [Math.cos(innerA0) * innerRadius, outer0[1], Math.sin(innerA0) * innerRadius];
			const inner1 = [Math.cos(innerA1) * innerRadius, outer1[1], Math.sin(innerA1) * innerRadius];
			pushMountainQuad(verts, idxs, inner0, inner1, outer1, outer0);
		}
	}

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
	geometry.setIndex(idxs);
	geometry.computeVertexNormals();
	displaceMountainDetail(geometry, maxHeight, seed + 7000, 0.78);

	for (let i = 0; i < geometry.attributes.position.count; i++) {
		if (geometry.attributes.position.getY(i) < 0) {
			geometry.attributes.position.setY(i, 0);
		}
	}
	geometry.computeVertexNormals();

	return geometry;
}

function createSurroundingRocks() {
	const mountainMaterial = createMountainMaterial();
	const maxHeight = 3.65;
	mountainRingState.walkableRadius = MOUNTAIN_INNER_RADIUS - CHARACTER_RADIUS - 0.08;
	const segmentCount = 48;
	const segmentAngle = (Math.PI * 2) / segmentCount;
	const mountainGroup = new THREE.Group();
	mountainGroup.name = 'SurroundingMountains';
	const mountainSeed = 4242;

	for (let s = 0; s < segmentCount; s++) {
		const thetaStart = s * segmentAngle;
		const geometry = buildVolumetricMountainSegment(
			MOUNTAIN_INNER_RADIUS,
			MOUNTAIN_RADIAL_DEPTH,
			maxHeight,
			mountainSeed,
			thetaStart,
			segmentAngle,
		);

		const mesh = new THREE.Mesh(geometry, mountainMaterial);
		mesh.name = `MountainRingSegment_${s}`;
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		mountainGroup.add(mesh);
		mountainVehicleBlockers.push({ object: mesh });
	}

	scene.add(mountainGroup);
}

function placeShed(model, x, z) {
	const box = new THREE.Box3().setFromObject(model);
	const center = box.getCenter(new THREE.Vector3());
	model.position.set(x - center.x, -SHED_GROUND_LOCAL_Y, z - center.z);
}

function addWorldAxisAlignedWall(shed, x0, x1, z0, z1, y0, y1, name) {
	const width = x1 - x0;
	const height = y1 - y0;
	const depth = z1 - z0;
	if (width <= 0 || height <= 0 || depth <= 0) {
		return null;
	}

	const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth));
	mesh.name = name;
	mesh.visible = false;
	const worldCenter = new THREE.Vector3(
		(x0 + x1) * 0.5,
		(y0 + y1) * 0.5,
		(z0 + z1) * 0.5,
	);
	mesh.position.copy(shed.worldToLocal(worldCenter));
	shed.add(mesh);
	return mesh;
}

function buildShedWallColliders(shed, shellBox, doorBox) {
	const walls = [];
	const y0 = Math.max(0, shellBox.min.y);
	const y1 = shellBox.max.y;
	const frontZ0 = shellBox.min.z;
	const frontZ1 = shellBox.min.z + WALL_THICKNESS;
	const t = WALL_THICKNESS;

	walls.push(addWorldAxisAlignedWall(
		shed, shellBox.min.x, shellBox.min.x + t, shellBox.min.z, shellBox.max.z, y0, y1, 'ShedWallLeft',
	));
	walls.push(addWorldAxisAlignedWall(
		shed, shellBox.max.x - t, shellBox.max.x, shellBox.min.z, shellBox.max.z, y0, y1, 'ShedWallRight',
	));
	walls.push(addWorldAxisAlignedWall(
		shed, shellBox.min.x, shellBox.max.x, shellBox.max.z - t, shellBox.max.z, y0, y1, 'ShedWallBack',
	));
	walls.push(addWorldAxisAlignedWall(
		shed, shellBox.min.x, doorBox.min.x, frontZ0, frontZ1, y0, y1, 'ShedWallFrontLeft',
	));
	walls.push(addWorldAxisAlignedWall(
		shed, doorBox.max.x, shellBox.max.x, frontZ0, frontZ1, y0, y1, 'ShedWallFrontRight',
	));
	walls.push(addWorldAxisAlignedWall(
		shed, doorBox.min.x, doorBox.max.x, frontZ0, frontZ1, doorBox.max.y, y1, 'ShedWallFrontHeader',
	));
	return walls.filter(Boolean);
}

async function setupShedDoor(shed) {
	const door = shed.getObjectByName('Door');
	if (!door?.parent) {
		console.warn('Shed door not found in GLB.');
		return;
	}

	shed.updateMatrixWorld(true);

	const doorBox = new THREE.Box3().setFromObject(door);
	const shellMesh = getShedObject(shed, 'Cube.004', 'Cube004');
	const shellBox = shellMesh
		? new THREE.Box3().setFromObject(shellMesh)
		: doorBox.clone();

	const hingeWorld = new THREE.Vector3(doorBox.min.x, doorBox.min.y, doorBox.min.z);
	const parent = door.parent;
	const hingeLocal = parent.worldToLocal(hingeWorld.clone());
	const doorOffset = door.position.clone().sub(hingeLocal);

	const pivot = new THREE.Object3D();
	pivot.name = 'DoorPivot';
	parent.remove(door);
	pivot.position.copy(hingeLocal);
	parent.add(pivot);
	pivot.add(door);
	door.position.copy(doorOffset);

	shedState.root = shed;
	shedState.doorPivot = pivot;
	buildShedColliders(shed, shellBox, doorBox);
	createShedLightFixture(shed, shellBox);
	createShedOutdoorDoorLight(shed, doorBox, shellBox);
	setupShedBasement(shed, shellBox);
	createShedGroundPad(shellBox);
	const driveway = createAsphaltDriveway(shellBox);
	configureShedLightLayers(shed);
	await parkCarInDriveway(driveway);
	updateShedDoorInteractPoint();
	updateShedNightLights();
	console.log('Shed door ready — press E when nearby to open/close.');
}

function updateShedDoorInteractPoint() {
	if (!shedState.root) {
		return;
	}

	const door = shedState.root.getObjectByName('Door');
	if (!door) {
		return;
	}

	const doorBox = new THREE.Box3().setFromObject(door);
	doorBox.getCenter(shedState.interactPoint);
	shedState.interactPoint.y = 0;
}

function updateShedDoor(delta) {
	if (!shedState.doorPivot) {
		return;
	}

	updateShedDoorInteractPoint();

	shedState.doorAngle = THREE.MathUtils.lerp(
		shedState.doorAngle,
		shedState.doorTargetAngle,
		Math.min(1, delta * 10),
	);
	shedState.doorPivot.rotation.y = shedState.doorAngle;

	const dx = characterPosition.x - shedState.interactPoint.x;
	const dz = characterPosition.z - shedState.interactPoint.z;
	const nearDoor = Math.hypot(dx, dz) <= DOOR_INTERACT_DISTANCE;
	shedState.canInteract = nearDoor;
}

function buildShedVehicleBarriers(shellBox, doorBox) {
	const pad = 0.22;
	const y0 = Math.max(-0.05, shellBox.min.y);
	const y1 = shellBox.max.y + 0.45;
	const t = 0.48;
	const frontZ = shellBox.min.z;

	addVehicleBoxCollider(
		new THREE.Vector3(shellBox.min.x - t, y0, shellBox.min.z - pad),
		new THREE.Vector3(shellBox.min.x, y1, shellBox.max.z + pad),
	);
	addVehicleBoxCollider(
		new THREE.Vector3(shellBox.max.x, y0, shellBox.min.z - pad),
		new THREE.Vector3(shellBox.max.x + t, y1, shellBox.max.z + pad),
	);
	addVehicleBoxCollider(
		new THREE.Vector3(shellBox.min.x - pad, y0, shellBox.max.z),
		new THREE.Vector3(shellBox.max.x + pad, y1, shellBox.max.z + t),
	);
	addVehicleBoxCollider(
		new THREE.Vector3(shellBox.min.x - pad, y0, frontZ - t),
		new THREE.Vector3(doorBox.min.x, y1, frontZ),
	);
	addVehicleBoxCollider(
		new THREE.Vector3(doorBox.max.x, y0, frontZ - t),
		new THREE.Vector3(shellBox.max.x + pad, y1, frontZ),
	);
	addVehicleBoxCollider(
		new THREE.Vector3(doorBox.min.x, doorBox.max.y, frontZ - t),
		new THREE.Vector3(doorBox.max.x, y1, frontZ),
	);
}

function buildShedColliders(shed, shellBox, doorBox) {
	staticColliders.length = 0;
	vehicleBlockers.length = 0;

	const wallMeshes = buildShedWallColliders(shed, shellBox, doorBox);
	for (let i = 0; i < wallMeshes.length; i++) {
		staticColliders.push({ object: wallMeshes[i] });
	}
	buildShedVehicleBarriers(shellBox, doorBox);

	shed.traverse((child) => {
		if (!child.isMesh) {
			return;
		}
		if (isShedMeshNameSkipped(child.name)) {
			return;
		}
		if (child.name.startsWith('ShedWall')) {
			return;
		}
		const meshBox = new THREE.Box3().setFromObject(child);
		const meshHeight = meshBox.max.y - meshBox.min.y;
		const meshSpan = Math.max(meshBox.max.x - meshBox.min.x, meshBox.max.z - meshBox.min.z);
		if (meshHeight <= 0.35 && meshSpan > 1.0) {
			return;
		}
		if (meshSpan > 2.2 && meshHeight > 1.5) {
			return;
		}
		let node = child;
		while (node) {
			if (node.name === 'Door' || node.name === 'DoorPivot') {
				return;
			}
			node = node.parent;
		}
		staticColliders.push({ object: child });
	});

	const door = shed.getObjectByName('Door');
	doorCollider.object = door;
}

function isDoorOpenEnough() {
	return shedState.doorOpen;
}

function applyCameraLookLimits() {
	if (!controls) {
		return;
	}
	if (isFirstPerson) {
		controls.minPolarAngle = 0.08;
		controls.maxPolarAngle = Math.PI - 0.08;
	} else {
		controls.minPolarAngle = 0.1;
		controls.maxPolarAngle = Math.PI * 0.48;
	}
}

function isInsideShedInterior(x, z) {
	if (!shedBasementState.active) {
		return false;
	}
	return (
		x >= shedBasementState.interiorMin.x
		&& x <= shedBasementState.interiorMax.x
		&& z >= shedBasementState.interiorMin.z
		&& z <= shedBasementState.interiorMax.z
	);
}

function getShedObject(shed, ...names) {
	for (let i = 0; i < names.length; i++) {
		const found = shed.getObjectByName(names[i]);
		if (found) {
			return found;
		}
	}
	return null;
}

function isShedMeshNameSkipped(name) {
	return SHED_COLLIDER_EXCLUDE.has(name)
		|| SHED_BASEMENT_MESH_COLLIDER_SKIP.has(name)
		|| SHED_INTERIOR_MESH_COLLIDER_SKIP.has(name);
}

function isOverShedHatch(x, z, elevation = characterElevation) {
	if (!shedBasementState.active) {
		return false;
	}
	const pad = CHARACTER_RADIUS * 0.45;
	const dx = Math.abs(x - shedBasementState.hatchCenter.x);
	const dz = Math.abs(z - shedBasementState.hatchCenter.z);
	if (
		dx > shedBasementState.hatchHalfSize + pad
		|| dz > shedBasementState.hatchHalfSize + pad
	) {
		return false;
	}
	return elevation >= SHED_INTERIOR_FLOOR_Y - 0.12
		&& elevation <= SHED_INTERIOR_FLOOR_Y + 0.12;
}

function isNearBasementLadderWall(x, z, elevation = characterElevation) {
	if (!shedBasementState.ladderActive) {
		return false;
	}
	const pad = CHARACTER_RADIUS + 0.15;
	return (
		x >= shedBasementState.ladderMin.x - pad
		&& x <= shedBasementState.ladderMax.x + pad
		&& z >= shedBasementState.ladderMin.z - pad
		&& z <= shedBasementState.ladderMax.z + pad
	);
}

function isNearBasementLadderXZ(x, z, elevation = characterElevation) {
	return isNearBasementLadderWall(x, z, elevation)
		&& elevation < SHED_INTERIOR_FLOOR_Y + 0.02;
}

function isFallingInShedShaft(elevation = characterElevation) {
	if (!shedBasementState.active) {
		return false;
	}
	if (elevation >= SHED_INTERIOR_FLOOR_Y - 0.1) {
		return false;
	}
	return isInsideShedInterior(characterPosition.x, characterPosition.z);
}

function isInBasement(elevation = characterElevation) {
	return elevation < SHED_INTERIOR_FLOOR_Y - 0.35;
}

function clampToBasementInterior(x, z) {
	const pad = CHARACTER_RADIUS + 0.04;
	return {
		x: THREE.MathUtils.clamp(x, shedBasementState.interiorMin.x + pad, shedBasementState.interiorMax.x - pad),
		z: THREE.MathUtils.clamp(z, shedBasementState.interiorMin.z + pad, shedBasementState.interiorMax.z - pad),
	};
}

function isAtHatchOpening(x = characterPosition.x, z = characterPosition.z, elevation = characterElevation) {
	return shedBasementState.active
		&& isOverShedHatch(x, z)
		&& elevation <= SHED_INTERIOR_FLOOR_Y + 0.12;
}

function addSceneBoxCollider(min, max, standable = false) {
	const size = new THREE.Vector3().subVectors(max, min);
	const center = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z));
	mesh.visible = false;
	mesh.position.copy(center);
	scene.add(mesh);
	if (standable) {
		standableSurfaces.push({ object: mesh });
	} else {
		staticColliders.push({ object: mesh });
	}
	return mesh;
}

function addVehicleBoxCollider(min, max) {
	const size = new THREE.Vector3().subVectors(max, min);
	const center = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z));
	mesh.name = 'VehicleBarrier';
	mesh.visible = false;
	mesh.position.copy(center);
	scene.add(mesh);
	vehicleBlockers.push({ object: mesh });
	return mesh;
}

function northWallRightQuarterCenter(ix0, ix1) {
	const wallWidth = ix1 - ix0;
	return ix0 + wallWidth * 0.125;
}

function addInteriorCeilingSlab(x0, x1, z0, z1) {
	if (x1 - x0 < 0.05 || z1 - z0 < 0.05) {
		return;
	}
	const thickness = 0.05;
	const y = SHED_INTERIOR_FLOOR_Y - 0.001;
	const material = new THREE.MeshStandardMaterial({
		color: 0xc9bc9e,
		roughness: 0.96,
		metalness: 0,
		side: THREE.DoubleSide,
	});
	const mesh = new THREE.Mesh(
		new THREE.BoxGeometry(x1 - x0, thickness, z1 - z0),
		material,
	);
	mesh.name = 'ShedInteriorCeiling';
	mesh.position.set((x0 + x1) * 0.5, y - thickness * 0.5, (z0 + z1) * 0.5);
	mesh.receiveShadow = true;
	mesh.layers.enable(SHED_INTERIOR_LIGHT_LAYER);
	scene.add(mesh);
}

function addInteriorFloorAroundHatch(ix0, ix1, iz0, iz1, hx0, hx1, hz0, hz1, gap = 0.05) {
	if (hz0 - gap > iz0 + 0.05) {
		addInteriorFloorSlab(ix0, ix1, iz0, hz0 - gap);
		addInteriorCeilingSlab(ix0, ix1, iz0, hz0 - gap);
	}
	if (hx0 - gap > ix0 + 0.05) {
		addInteriorFloorSlab(ix0, hx0 - gap, Math.max(iz0, hz0 - gap), hz1);
		addInteriorCeilingSlab(ix0, hx0 - gap, Math.max(iz0, hz0 - gap), hz1);
	}
	if (hx1 + gap < ix1 - 0.05) {
		addInteriorFloorSlab(hx1 + gap, ix1, Math.max(iz0, hz0 - gap), hz1);
		addInteriorCeilingSlab(hx1 + gap, ix1, Math.max(iz0, hz0 - gap), hz1);
	}
}

function addInteriorFloorSlab(x0, x1, z0, z1, y = SHED_INTERIOR_FLOOR_Y) {
	const thickness = 0.08;
	addSceneBoxCollider(
		new THREE.Vector3(x0, y - thickness * 0.5, z0),
		new THREE.Vector3(x1, y + thickness * 0.5, z1),
		true,
	);
}

function shouldSkipCollider(box) {
	const height = box.max.y - box.min.y;
	return box.max.y <= 0.15 && height <= 0.25;
}

function colliderAffectsCharacterXZ(box) {
	const sizeX = box.max.x - box.min.x;
	const sizeZ = box.max.z - box.min.z;
	const height = box.max.y - box.min.y;
	if (height <= 0.35) {
		return false;
	}
	if (sizeX > 2.2 && sizeZ > 2.2 && height > 1.5) {
		return false;
	}
	return height >= Math.min(sizeX, sizeZ) * 0.45;
}

function shouldSkipShaftCollider(box) {
	if (!isFallingInShedShaft()) {
		return false;
	}
	const height = box.max.y - box.min.y;
	if (height <= 0.35) {
		return true;
	}
	if (box.max.y <= SHED_INTERIOR_FLOOR_Y + 0.2 && height > 0.8) {
		return true;
	}
	return false;
}

function colliderOverlapsCharacter(box) {
	if (isInBasement() && box.min.y >= SHED_INTERIOR_FLOOR_Y - 0.25) {
		return false;
	}
	const feet = characterElevation;
	const head = characterElevation + CHARACTER_HEIGHT;
	if (feet >= box.max.y - 0.1) {
		return false;
	}
	return box.max.y >= feet && box.min.y <= head;
}

function resolveShedCeiling() {
	if (!shedState.root || characterElevation <= shedBasementState.interiorFloorY + 0.05) {
		return;
	}
	if (!isInsideShedInterior(characterPosition.x, characterPosition.z)) {
		return;
	}
	const shellMesh = getShedObject(shedState.root, 'Cube.004', 'Cube004');
	if (!shellMesh) {
		return;
	}
	const shellBox = new THREE.Box3().setFromObject(shellMesh);
	const ceilingY = shellBox.max.y - 0.1;
	const head = characterElevation + CHARACTER_HEIGHT;
	if (head > ceilingY && verticalVelocity > 0) {
		characterElevation = Math.max(shedBasementState.interiorFloorY, ceilingY - CHARACTER_HEIGHT);
		verticalVelocity = 0;
		jumpCount = 0;
		isJumping = false;
	}
}

function resolveBasementLadderZone(shed, ix0, ix1, iz0, iz1, floorY, interiorY) {
	shedBasementState.ladderActive = true;

	const halfLadderWidth = 0.4;
	const cx = northWallRightQuarterCenter(ix0, ix1);

	shedBasementState.ladderMin.set(cx - halfLadderWidth, floorY, iz1 - 0.38);
	shedBasementState.ladderMax.set(cx + halfLadderWidth, interiorY + 0.15, iz1 - 0.04);
	shedBasementState.ladderTopY = interiorY + 0.15;
	shedBasementState.ladderAssistMaxY = shedBasementState.ladderTopY + LADDER_ASSIST_ABOVE_TOP;
}

function isLadderClimbActive(elevation = characterElevation) {
	if (!keys.forward) {
		ladderDismountActive = false;
		return false;
	}

	const dismountZ = shedBasementState.interiorMax.z - 1.05;
	if (ladderDismountActive) {
		return characterPosition.z > dismountZ + 0.04;
	}

	if (!isNearBasementLadderWall(characterPosition.x, characterPosition.z, elevation)) {
		return false;
	}

	if (elevation >= shedBasementState.ladderTopY - 0.05) {
		return characterPosition.z > dismountZ + 0.04;
	}

	return elevation < shedBasementState.ladderAssistMaxY + 0.04;
}

function tryLadderJumpDown() {
	if (!shedBasementState.active) {
		return false;
	}

	if (
		isOverShedHatch(characterPosition.x, characterPosition.z)
		&& characterElevation >= SHED_INTERIOR_FLOOR_Y - 0.08
	) {
		verticalVelocity = -4.2;
		isJumping = true;
		jumpCount = 1;
		return true;
	}

	if (!isNearBasementLadderWall(characterPosition.x, characterPosition.z)) {
		return false;
	}
	if (characterElevation <= SHED_BASEMENT_FLOOR_Y + 0.35) {
		return false;
	}

	verticalVelocity = -5.2;
	isJumping = true;
	jumpCount = 1;
	return true;
}

function applyDrivingCameraFov() {
	if (!camera) {
		return;
	}
	camera.fov = carState.isDriving && isFirstPerson ? DRIVE_FP_FOV : DEFAULT_CAMERA_FOV;
	camera.updateProjectionMatrix();
}

function isNearBasementLadder(x, z, elevation = characterElevation) {
	return isLadderClimbActive(elevation)
		&& isNearBasementLadderWall(x, z, elevation);
}

function updateBasementLadderClimb(delta) {
	if (!currentVrm || carState.isDriving) {
		return;
	}
	if (!ladderDismountActive && !isNearBasementLadderWall(characterPosition.x, characterPosition.z)) {
		return;
	}
	if (!keys.forward) {
		ladderDismountActive = false;
		return;
	}

	const ladderCenterX = (shedBasementState.ladderMin.x + shedBasementState.ladderMax.x) * 0.5;
	const ladderZ = (shedBasementState.ladderMin.z + shedBasementState.ladderMax.z) * 0.5;
	const dismountZ = shedBasementState.interiorMax.z - 1.05;
	const climbSpeed = 2.6;
	const ladderTop = shedBasementState.ladderTopY;

	if (characterElevation >= ladderTop - 0.015 || ladderDismountActive) {
		ladderDismountActive = true;
		characterElevation = THREE.MathUtils.lerp(
			characterElevation,
			SHED_INTERIOR_FLOOR_Y,
			Math.min(1, delta * 10),
		);
		characterPosition.x = THREE.MathUtils.lerp(characterPosition.x, ladderCenterX, Math.min(1, delta * 12));
		characterPosition.z = THREE.MathUtils.lerp(characterPosition.z, dismountZ, Math.min(1, delta * 16));
		verticalVelocity = 0;
		isJumping = false;
		jumpCount = 0;

		if (
			Math.abs(characterPosition.z - dismountZ) < 0.08
			&& characterElevation <= SHED_INTERIOR_FLOOR_Y + 0.03
		) {
			ladderDismountActive = false;
			characterElevation = SHED_INTERIOR_FLOOR_Y;
		}
		return;
	}

	verticalVelocity = 0;
	isJumping = false;
	jumpCount = 0;

	characterPosition.x = THREE.MathUtils.lerp(characterPosition.x, ladderCenterX, Math.min(1, delta * 10));
	characterElevation = Math.min(characterElevation + climbSpeed * delta, ladderTop - 0.015);
	characterPosition.z = THREE.MathUtils.lerp(characterPosition.z, ladderZ, Math.min(1, delta * 10));
}

function resolveBasementCeiling() {
	if (!isInBasement() || !shedBasementState.active) {
		return;
	}
	if (!isInsideShedInterior(characterPosition.x, characterPosition.z)) {
		return;
	}
	if (isOverShedHatch(characterPosition.x, characterPosition.z)) {
		return;
	}
	if (isNearBasementLadderWall(characterPosition.x, characterPosition.z) && keys.forward) {
		return;
	}
	if (ladderDismountActive) {
		return;
	}
	const ceilingY = SHED_INTERIOR_FLOOR_Y - 0.08;
	const head = characterElevation + CHARACTER_HEIGHT;
	if (head > ceilingY && verticalVelocity > 0) {
		characterElevation = Math.max(SHED_BASEMENT_FLOOR_Y, ceilingY - CHARACTER_HEIGHT);
		verticalVelocity = 0;
		jumpCount = 0;
		isJumping = false;
	}
}

function updateGrassShedMask(shellBox) {
	cullGrassBladesInShed(shellBox);
	if (!grassUniforms || !shedBasementState.active) {
		return;
	}
	grassUniforms.uShedMaskMin.value.set(
		shedBasementState.interiorMin.x,
		-999,
		shedBasementState.interiorMin.z,
	);
	grassUniforms.uShedMaskMax.value.set(
		shedBasementState.interiorMax.x,
		999,
		shedBasementState.interiorMax.z,
	);
	grassUniforms.uShedMaskActive.value = 1;
}

function sampleBasementFloorHeight(x, z) {
	const inset = CHARACTER_RADIUS * 0.55;
	let groundY = SHED_BASEMENT_FLOOR_Y;
	for (let i = 0; i < standableSurfaces.length; i++) {
		collisionBox.setFromObject(standableSurfaces[i].object);
		if (collisionBox.max.y > SHED_INTERIOR_FLOOR_Y - 0.2) {
			continue;
		}
		if (
			x >= collisionBox.min.x + inset
			&& x <= collisionBox.max.x - inset
			&& z >= collisionBox.min.z + inset
			&& z <= collisionBox.max.z - inset
		) {
			groundY = Math.max(groundY, collisionBox.max.y);
		}
	}
	return groundY;
}

function sampleGroundHeight(x, z, currentElevation = 0, verticalVelocity = 0) {
	const inset = CHARACTER_RADIUS * 0.7;
	const overHatch = isOverShedHatch(x, z);
	const insideInterior = isInsideShedInterior(x, z);
	const interiorY = SHED_INTERIOR_FLOOR_Y;
	const belowInterior = currentElevation < interiorY - 0.08;
	const inBasement = currentElevation < interiorY - 0.35;

	if (inBasement) {
		return sampleBasementFloorHeight(x, z);
	}

	if (insideInterior && (belowInterior || overHatch)) {
		if (
			currentElevation >= interiorY - 0.15
			|| ladderDismountActive
			|| isLadderClimbActive(currentElevation)
		) {
			return interiorY;
		}
		if (verticalVelocity > 0.15 && currentElevation > interiorY + 0.05) {
			return interiorY;
		}
		return sampleBasementFloorHeight(x, z);
	}

	let groundY = 0;
	if (insideInterior) {
		groundY = interiorY;
	}

	for (let i = 0; i < standableSurfaces.length; i++) {
		collisionBox.setFromObject(standableSurfaces[i].object);
		if (
			x >= collisionBox.min.x + inset
			&& x <= collisionBox.max.x - inset
			&& z >= collisionBox.min.z + inset
			&& z <= collisionBox.max.z - inset
		) {
			const surfaceY = collisionBox.max.y;
			if (surfaceY <= SHED_BASEMENT_FLOOR_Y + 0.2) {
				continue;
			}
			groundY = Math.max(groundY, surfaceY);
		}
	}

	return groundY;
}

function colliderBlocksVehicle(box) {
	if (box.max.y < 0.08) {
		return false;
	}
	const height = box.max.y - box.min.y;
	const sizeX = box.max.x - box.min.x;
	const sizeZ = box.max.z - box.min.z;
	if (height <= 0.2 && Math.max(sizeX, sizeZ) > 1.2) {
		return false;
	}
	return height >= 0.18;
}

function getCarWorldHullBox(car, target) {
	target.makeEmpty();
	const hull = carState.hullLocal;
	if (hull.isEmpty()) {
		target.setFromCenterAndSize(
			car.position,
			new THREE.Vector3(2.2, 1.2, 4.4),
		);
		return target;
	}

	car.updateMatrixWorld(true);
	const pad = CAR_HULL_SURFACE_PAD;
	const xs = [hull.min.x - pad, hull.max.x + pad];
	const ys = [hull.min.y, hull.max.y];
	const zs = [hull.min.z - pad, hull.max.z + pad];
	for (let xi = 0; xi < 2; xi++) {
		for (let yi = 0; yi < 2; yi++) {
			for (let zi = 0; zi < 2; zi++) {
				carHullCorner.set(xs[xi], ys[yi], zs[zi]).applyMatrix4(car.matrixWorld);
				target.expandByPoint(carHullCorner);
			}
		}
	}
	return target;
}

function overlapsAabbXZ(a, b) {
	return a.min.x < b.max.x
		&& a.max.x > b.min.x
		&& a.min.z < b.max.z
		&& a.max.z > b.min.z;
}

function computeAabbXZSeparation(mobile, fixed, margin = CAR_VEHICLE_COLLISION_MARGIN) {
	const overlapX = Math.min(mobile.max.x, fixed.max.x) - Math.max(mobile.min.x, fixed.min.x);
	const overlapZ = Math.min(mobile.max.z, fixed.max.z) - Math.max(mobile.min.z, fixed.min.z);
	if (overlapX <= 0 || overlapZ <= 0) {
		return null;
	}

	const mobileCx = (mobile.min.x + mobile.max.x) * 0.5;
	const mobileCz = (mobile.min.z + mobile.max.z) * 0.5;
	const fixedCx = (fixed.min.x + fixed.max.x) * 0.5;
	const fixedCz = (fixed.min.z + fixed.max.z) * 0.5;

	if (overlapX < overlapZ) {
		const push = overlapX + margin;
		return {
			x: mobileCx < fixedCx ? -push : push,
			z: 0,
		};
	}

	const push = overlapZ + margin;
	return {
		x: 0,
		z: mobileCz < fixedCz ? -push : push,
	};
}

function pushVehicleHullOutOfBox(car, wallBox) {
	if (!colliderBlocksVehicle(wallBox)) {
		return false;
	}

	getCarWorldHullBox(car, carWorldHullBox);
	if (!overlapsAabbXZ(carWorldHullBox, wallBox)) {
		return false;
	}

	const separation = computeAabbXZSeparation(carWorldHullBox, wallBox);
	if (!separation) {
		return false;
	}

	car.position.x += separation.x;
	car.position.z += separation.z;
	return true;
}
function pushOutOfBoxXZ(x, z, box, radius = CHARACTER_RADIUS, ignoreHeight = false) {
	if (!ignoreHeight) {
		if (!colliderOverlapsCharacter(box) || !colliderAffectsCharacterXZ(box)) {
			return { x, z };
		}
	} else if (!colliderBlocksVehicle(box)) {
		return { x, z };
	}

	const closestX = THREE.MathUtils.clamp(x, box.min.x, box.max.x);
	const closestZ = THREE.MathUtils.clamp(z, box.min.z, box.max.z);
	let dx = x - closestX;
	let dz = z - closestZ;
	const distSq = dx * dx + dz * dz;

	if (distSq >= radius * radius) {
		return { x, z };
	}

	if (distSq < 1e-8) {
		const toMinX = x - box.min.x;
		const toMaxX = box.max.x - x;
		const toMinZ = z - box.min.z;
		const toMaxZ = box.max.z - z;
		const minPen = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
		if (minPen === toMinX) {
			x = box.min.x - radius;
		} else if (minPen === toMaxX) {
			x = box.max.x + radius;
		} else if (minPen === toMinZ) {
			z = box.min.z - radius;
		} else {
			z = box.max.z + radius;
		}
		return { x, z };
	}

	const dist = Math.sqrt(distSq);
	const push = (radius - dist) / dist;
	return {
		x: x + dx * push,
		z: z + dz * push,
	};
}

function resolveMountainRingCollision(x, z, margin = CHARACTER_RADIUS) {
	const dist = Math.hypot(x, z);
	const limit = mountainRingState.walkableRadius - margin * 0.35;
	if (dist <= limit || dist < 1e-6) {
		return { x, z };
	}

	const scale = limit / dist;
	return { x: x * scale, z: z * scale };
}

function resolveCharacterCollisions(x, z) {
	if (isFallingInShedShaft() || isAtHatchOpening(x, z)) {
		return { x, z };
	}

	let resolvedX = x;
	let resolvedZ = z;

	for (let pass = 0; pass < 3; pass++) {
		for (let i = 0; i < staticColliders.length; i++) {
			collisionBox.setFromObject(staticColliders[i].object);
			if (shouldSkipCollider(collisionBox) || shouldSkipShaftCollider(collisionBox)) {
				continue;
			}
			const pushed = pushOutOfBoxXZ(resolvedX, resolvedZ, collisionBox);
			resolvedX = pushed.x;
			resolvedZ = pushed.z;
		}

		const mountainPush = resolveMountainRingCollision(resolvedX, resolvedZ);
		resolvedX = mountainPush.x;
		resolvedZ = mountainPush.z;

		if (doorCollider.object && !isDoorOpenEnough()) {
			collisionBox.setFromObject(doorCollider.object);
			const pushed = pushOutOfBoxXZ(resolvedX, resolvedZ, collisionBox);
			resolvedX = pushed.x;
			resolvedZ = pushed.z;
		}
	}

	if (isInBasement()) {
		return clampToBasementInterior(resolvedX, resolvedZ);
	}

	return { x: resolvedX, z: resolvedZ };
}

function isColliderPartOfCar(object) {
	if (!carState.root) {
		return false;
	}
	let node = object;
	while (node) {
		if (node === carState.root) {
			return true;
		}
		node = node.parent;
	}
	return false;
}

function resolveVehicleCollisions(car) {
	const savedY = car.position.y;
	const savedRotY = car.rotation.y;

	for (let pass = 0; pass < 10; pass++) {
		let moved = false;

		for (let i = 0; i < staticColliders.length; i++) {
			const colliderObject = staticColliders[i].object;
			if (isColliderPartOfCar(colliderObject)) {
				continue;
			}
			collisionBox.setFromObject(colliderObject);
			if (shouldSkipCollider(collisionBox)) {
				continue;
			}
			if (pushVehicleHullOutOfBox(car, collisionBox)) {
				moved = true;
			}
		}

		for (let i = 0; i < vehicleBlockers.length; i++) {
			collisionBox.setFromObject(vehicleBlockers[i].object);
			if (pushVehicleHullOutOfBox(car, collisionBox)) {
				moved = true;
			}
		}

		for (let i = 0; i < mountainVehicleBlockers.length; i++) {
			collisionBox.setFromObject(mountainVehicleBlockers[i].object);
			if (pushVehicleHullOutOfBox(car, collisionBox)) {
				moved = true;
			}
		}

		if (doorCollider.object && !isDoorOpenEnough()) {
			collisionBox.setFromObject(doorCollider.object);
			if (pushVehicleHullOutOfBox(car, collisionBox)) {
				moved = true;
			}
		}

		if (!moved) {
			break;
		}
	}

	car.position.y = savedY;
	car.rotation.y = savedRotY;
	getCarWorldHullBox(car, carWorldHullBox);

	const ringLimit = mountainRingState.walkableRadius - 0.15;
	const hullCenterX = (carWorldHullBox.min.x + carWorldHullBox.max.x) * 0.5;
	const hullCenterZ = (carWorldHullBox.min.z + carWorldHullBox.max.z) * 0.5;
	let ringDx = 0;
	let ringDz = 0;
	let ringHits = 0;

	for (let xi = 0; xi < 2; xi++) {
		for (let zi = 0; zi < 2; zi++) {
			const cornerX = xi === 0 ? carWorldHullBox.min.x : carWorldHullBox.max.x;
			const cornerZ = zi === 0 ? carWorldHullBox.min.z : carWorldHullBox.max.z;
			const dist = Math.hypot(cornerX, cornerZ);
			if (dist > ringLimit && dist > 1e-6) {
				const scale = ringLimit / dist;
				ringDx += cornerX * scale - cornerX;
				ringDz += cornerZ * scale - cornerZ;
				ringHits += 1;
			}
		}
	}

	if (ringHits > 0) {
		car.position.x += ringDx / ringHits;
		car.position.z += ringDz / ringHits;
	} else {
		const centerDist = Math.hypot(hullCenterX, hullCenterZ);
		if (centerDist > ringLimit && centerDist > 1e-6) {
			const scale = ringLimit / centerDist;
			car.position.x += hullCenterX * scale - hullCenterX;
			car.position.z += hullCenterZ * scale - hullCenterZ;
		}
	}

	return { x: car.position.x, z: car.position.z };
}

function buildSimpleBulbLight(options = {}) {
	const {
		intensity = 16,
		distance = 9.5,
		castShadow = true,
		lightLayer = null,
		emissiveIntensity = 2.4,
		cordLength = 0,
		includeLight = true,
	} = options;
	const fixtureGroup = new THREE.Group();
	fixtureGroup.name = 'SimpleBulbLight';

	let bulbHangY = 0;
	if (cordLength > 0) {
		const mount = new THREE.Mesh(
			new THREE.CylinderGeometry(0.042, 0.038, 0.018, 12),
			new THREE.MeshStandardMaterial({ color: 0x2a2826, metalness: 0.65, roughness: 0.48 }),
		);
		mount.position.y = -0.009;
		fixtureGroup.add(mount);

		const cord = new THREE.Mesh(
			new THREE.CylinderGeometry(0.0045, 0.0045, cordLength, 8),
			new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.94, metalness: 0.04 }),
		);
		cord.position.y = -0.018 - cordLength * 0.5;
		fixtureGroup.add(cord);

		bulbHangY = -0.018 - cordLength;
	}

	const socket = new THREE.Mesh(
		new THREE.CylinderGeometry(0.038, 0.034, 0.05, 12),
		new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.75, roughness: 0.42 }),
	);
	socket.position.y = bulbHangY - 0.025;
	fixtureGroup.add(socket);

	const bulb = new THREE.Mesh(
		new THREE.SphereGeometry(0.095, 20, 16),
		new THREE.MeshStandardMaterial({
			color: 0xfffff0,
			emissive: 0xffc860,
			emissiveIntensity,
			roughness: 0.08,
			metalness: 0.0,
			transparent: true,
			opacity: 0.92,
		}),
	);
	bulb.name = 'BulbGlass';
	bulb.position.y = bulbHangY - 0.11;
	fixtureGroup.add(bulb);

	const bulbFilament = new THREE.Mesh(
		new THREE.TorusGeometry(0.028, 0.004, 8, 16),
		new THREE.MeshStandardMaterial({
			color: 0xfff8d0,
			emissive: 0xffa840,
			emissiveIntensity: 3.5,
			roughness: 0.2,
		}),
	);
	bulbFilament.rotation.x = Math.PI / 2;
	bulbFilament.position.y = bulbHangY - 0.11;
	fixtureGroup.add(bulbFilament);

	if (includeLight) {
		const bulbLight = new THREE.PointLight(0xffe8c0, intensity, distance, 1.45);
		bulbLight.name = 'BulbPointLight';
		bulbLight.position.set(0, bulbHangY - 0.11, 0);
		bulbLight.castShadow = castShadow;
		if (castShadow) {
			bulbLight.shadow.mapSize.set(1024, 1024);
			bulbLight.shadow.bias = -0.0015;
			bulbLight.shadow.normalBias = 0.02;
			bulbLight.shadow.radius = 2.5;
		}
		fixtureGroup.add(bulbLight);

		if (lightLayer !== null) {
			fixtureGroup.traverse((child) => {
				child.layers.set(lightLayer);
			});
		}
	}

	return fixtureGroup;
}

function isShedShellMesh(child) {
	return child.isMesh && SHED_COLLIDER_EXCLUDE.has(child.name);
}

function isShedLightFixtureMesh(child) {
	if (!child.isMesh) {
		return false;
	}
	if (SHED_LIGHT_FIXTURE_SKIP.has(child.name)) {
		return true;
	}
	return child.parent?.name === 'ShedOutdoorDoorLight' || child.parent?.name === 'ShedLightFixture';
}

function isShedLightReceiverMesh(child) {
	if (!child.isMesh || isShedLightFixtureMesh(child)) {
		return false;
	}
	if (child.name === 'Door') {
		return false;
	}
	return !isShedShellMesh(child);
}

function assignBasementMeshesToLightLayer(shed) {
	configureShedLightLayers(shed);
}

function assignShedInteriorLightReceivers(shed) {
	configureShedLightLayers(shed);
}

function configureShedLightLayers(shed) {
	shed.traverse((child) => {
		if (!child.isMesh || isShedLightFixtureMesh(child)) {
			return;
		}
		if (isShedShellMesh(child) || child.name === 'Door') {
			child.layers.disable(BASEMENT_LIGHT_LAYER);
			child.layers.disable(SHED_INTERIOR_LIGHT_LAYER);
			child.layers.disable(SHED_OUTDOOR_LIGHT_LAYER);
			return;
		}
		child.layers.enable(BASEMENT_LIGHT_LAYER);
		child.layers.enable(SHED_INTERIOR_LIGHT_LAYER);
	});
	scene?.traverse((child) => {
		if (!child.isMesh) {
			return;
		}
		if (child.name === 'ShedInteriorCeiling') {
			child.layers.enable(SHED_INTERIOR_LIGHT_LAYER);
			child.layers.enable(BASEMENT_LIGHT_LAYER);
		}
		if (child.parent?.name === 'ShedGroundPad' || child.parent?.name === 'AsphaltDriveway') {
			child.layers.enable(SHED_OUTDOOR_LIGHT_LAYER);
		}
	});
	if (platformMesh) {
		platformMesh.layers.enable(SHED_OUTDOOR_LIGHT_LAYER);
	}
}

function updateBasementLightingContext() {
	if (!currentVrm) {
		return;
	}
	if (isInBasement()) {
		currentVrm.scene.layers.enable(BASEMENT_LIGHT_LAYER);
	} else {
		currentVrm.scene.layers.disable(BASEMENT_LIGHT_LAYER);
	}
}

function updateShedInteriorLightingContext() {
	if (!currentVrm) {
		return;
	}
	const insideShell = isInsideShedInterior(characterPosition.x, characterPosition.z);
	const useInteriorLight = ladderDismountActive
		|| (insideShell && !isInBasement() && characterElevation >= SHED_INTERIOR_FLOOR_Y - 0.35);
	if (useInteriorLight) {
		currentVrm.scene.layers.enable(SHED_INTERIOR_LIGHT_LAYER);
	} else {
		currentVrm.scene.layers.disable(SHED_INTERIOR_LIGHT_LAYER);
	}
}

function tuneShedInteriorMaterials(shed) {
	shed.traverse((child) => {
		if (!child.isMesh || !child.material) {
			return;
		}
		const materials = Array.isArray(child.material) ? child.material : [child.material];
		for (const material of materials) {
			const isFloor = material.name === 'Plywood' || material.name === 'BFloor';
			if (isFloor) {
				material.roughness = Math.max(material.roughness ?? 0.75, 0.94);
				material.metalness = 0;
				material.userData.envMapIntensity = 0.06;
				material.envMapIntensity = 0.06;
			}
		}
	});
}

function resolveDoorExteriorFace(doorBox, shellBox) {
	const doorCenter = doorBox.getCenter(new THREE.Vector3());
	const shellCenter = shellBox.getCenter(new THREE.Vector3());
	const outward = new THREE.Vector3(
		doorCenter.x - shellCenter.x,
		0,
		doorCenter.z - shellCenter.z,
	);
	if (outward.lengthSq() < 1e-6) {
		outward.set(0, 0, -1);
	} else {
		outward.normalize();
	}

	const face = doorCenter.clone();
	if (Math.abs(outward.z) >= Math.abs(outward.x)) {
		face.z = outward.z >= 0 ? shellBox.max.z : shellBox.min.z;
	} else {
		face.x = outward.x >= 0 ? shellBox.max.x : shellBox.min.x;
	}
	face.y = doorBox.max.y + 0.19;
	return { face, outward };
}

function addSceneNightPointLight(position, color, options = {}) {
	const {
		distance = 16,
		decay = 1.12,
		castShadow = false,
	} = options;
	const light = new THREE.PointLight(color, 0, distance, decay);
	light.position.copy(position);
	light.castShadow = castShadow;
	scene.add(light);
	return light;
}

function addShedDirectionalLight(from, to, color, options = {}) {
	const {
		intensity = 0.4,
		layer = 0,
	} = options;
	const light = new THREE.DirectionalLight(color, intensity);
	light.position.copy(from);
	light.target.position.copy(to);
	light.layers.set(layer);
	scene.add(light);
	scene.add(light.target);
	light.target.updateMatrixWorld();
	return light;
}

function createShedLightFixture(shed, shellBox) {
	const centerX = (shellBox.min.x + shellBox.max.x) * 0.5;
	const centerZ = (shellBox.min.z + shellBox.max.z) * 0.5;
	const ceilingY = shellBox.max.y - 0.14;
	const fixtureWorld = new THREE.Vector3(centerX, ceilingY, centerZ);
	const floorTarget = new THREE.Vector3(centerX, SHED_INTERIOR_FLOOR_Y + 0.05, centerZ);

	const fixtureGroup = buildSimpleBulbLight({
		emissiveIntensity: 0,
		includeLight: false,
	});
	fixtureGroup.name = 'ShedLightFixture';
	fixtureGroup.position.copy(shed.worldToLocal(fixtureWorld.clone()));
	shed.add(fixtureGroup);
	shedState.lightFixture = fixtureGroup;
	shedState.indoorBulbMesh = fixtureGroup.getObjectByName('BulbGlass');

	shedState.indoorBulbLight = addShedDirectionalLight(
		new THREE.Vector3(centerX, ceilingY + 2.2, centerZ),
		floorTarget,
		0xffe8c8,
		{ intensity: 2.4, layer: SHED_INTERIOR_LIGHT_LAYER },
	);
	shedState.indoorFillLight = addShedDirectionalLight(
		new THREE.Vector3(centerX + 1.6, ceilingY + 1.4, centerZ - 1.2),
		floorTarget,
		0xffd8a8,
		{ intensity: 1.05, layer: SHED_INTERIOR_LIGHT_LAYER },
	);
	shedState.indoorCornerLights = [];
}

function createShedOutdoorDoorLight(shed, doorBox, shellBox) {
	const { face, outward } = resolveDoorExteriorFace(doorBox, shellBox);
	const mountWorld = face.clone().addScaledVector(outward, 0.045);

	const fixture = new THREE.Group();
	fixture.name = 'ShedOutdoorDoorLight';

	const backplate = new THREE.Mesh(
		new THREE.BoxGeometry(0.12, 0.16, 0.035),
		new THREE.MeshStandardMaterial({ color: 0x2c2822, metalness: 0.72, roughness: 0.42 }),
	);
	backplate.position.z = -0.018;
	fixture.add(backplate);

	const arm = new THREE.Mesh(
		new THREE.BoxGeometry(0.04, 0.04, 0.1),
		new THREE.MeshStandardMaterial({ color: 0x1e1c18, metalness: 0.68, roughness: 0.48 }),
	);
	arm.position.set(0, -0.03, 0.03);
	fixture.add(arm);

	const hood = new THREE.Mesh(
		new THREE.BoxGeometry(0.14, 0.04, 0.08),
		new THREE.MeshStandardMaterial({ color: 0x181614, metalness: 0.66, roughness: 0.52 }),
	);
	hood.position.set(0, -0.05, 0.06);
	fixture.add(hood);

	const bulbMesh = new THREE.Mesh(
		new THREE.SphereGeometry(0.042, 14, 12),
		new THREE.MeshStandardMaterial({
			color: 0xfff0d8,
			emissive: 0xffb860,
			emissiveIntensity: 0,
			roughness: 0.12,
			transparent: true,
			opacity: 0.94,
		}),
	);
	bulbMesh.name = 'OutdoorDoorBulb';
	bulbMesh.position.set(0, -0.055, 0.07);
	fixture.add(bulbMesh);

	const fixtureForward = new THREE.Vector3(0, 0, 1);
	fixture.quaternion.setFromUnitVectors(fixtureForward, outward);
	fixture.position.copy(shed.worldToLocal(mountWorld.clone()));
	shed.add(fixture);
	shedState.outdoorDoorBulb = bulbMesh;

	const lightWorld = mountWorld.clone();
	lightWorld.y += 0.05;
	const outdoorTarget = lightWorld.clone().addScaledVector(outward, 2.4);
	outdoorTarget.y = Math.max(0.04, lightWorld.y - 1.6);
	shedState.outdoorDoorLight = addShedDirectionalLight(
		lightWorld.clone().addScaledVector(outward, 0.35),
		outdoorTarget,
		0xffe0b8,
		{ intensity: 1.35, layer: SHED_OUTDOOR_LIGHT_LAYER },
	);
}

function resolveHatchCenterFromModel(shed, shellBox, ix0, ix1, iz0, iz1) {
	const halfSize = 0.46;
	const cx = northWallRightQuarterCenter(ix0, ix1);
	return {
		center: new THREE.Vector3(
			cx,
			SHED_INTERIOR_FLOOR_Y,
			iz1 - halfSize - 0.05,
		),
		halfSize,
	};
}

function setupShedBasement(shed, shellBox) {
	const margin = 0.18;
	const ix0 = shellBox.min.x + margin;
	const ix1 = shellBox.max.x - margin;
	const iz0 = shellBox.min.z + margin;
	const iz1 = shellBox.max.z - margin;
	const floorY = SHED_BASEMENT_FLOOR_Y;
	const interiorY = SHED_INTERIOR_FLOOR_Y;

	shedBasementState.interiorMin.set(ix0, interiorY, iz0);
	shedBasementState.interiorMax.set(ix1, interiorY, iz1);

	const hatch = resolveHatchCenterFromModel(shed, shellBox, ix0, ix1, iz0, iz1);
	shedBasementState.hatchCenter.copy(hatch.center);
	shedBasementState.hatchHalfSize = hatch.halfSize;
	shedBasementState.active = true;

	const hs = shedBasementState.hatchHalfSize;
	const hx0 = shedBasementState.hatchCenter.x - hs;
	const hx1 = shedBasementState.hatchCenter.x + hs;
	const hz0 = shedBasementState.hatchCenter.z - hs;
	const hz1 = shedBasementState.hatchCenter.z + hs;
	const slabGap = 0.05;

	addInteriorFloorAroundHatch(ix0, ix1, iz0, iz1, hx0, hx1, hz0, hz1, slabGap);

	addSceneBoxCollider(
		new THREE.Vector3(ix0, floorY - 0.04, iz0),
		new THREE.Vector3(ix1, floorY + 0.04, iz1),
		true,
	);

	const t = WALL_THICKNESS;
	addSceneBoxCollider(new THREE.Vector3(ix0, floorY, iz0), new THREE.Vector3(ix0 + t, interiorY, iz1));
	addSceneBoxCollider(new THREE.Vector3(ix1 - t, floorY, iz0), new THREE.Vector3(ix1, interiorY, iz1));
	addSceneBoxCollider(new THREE.Vector3(ix0, floorY, iz0), new THREE.Vector3(ix1, interiorY, iz0 + t));
	addSceneBoxCollider(new THREE.Vector3(ix0, floorY, iz1 - t), new THREE.Vector3(ix1, interiorY, iz1));

	updateGrassShedMask(shellBox);
	assignBasementMeshesToLightLayer(shed);
	assignShedInteriorLightReceivers(shed);
	resolveBasementLadderZone(shed, ix0, ix1, iz0, iz1, floorY, interiorY);

	const basementLightY = interiorY - 0.009;
	const basementCenter = new THREE.Vector3((ix0 + ix1) * 0.5, basementLightY, (iz0 + iz1) * 0.5);
	const basementLight = buildSimpleBulbLight({
		intensity: 0,
		emissiveIntensity: 0,
		distance: 10,
		castShadow: false,
		lightLayer: BASEMENT_LIGHT_LAYER,
		cordLength: 0.24,
		includeLight: false,
	});
	basementLight.position.copy(basementCenter);
	scene.add(basementLight);
	shedState.basementLight = basementLight;
	shedState.basementBulbLight = addShedDirectionalLight(
		new THREE.Vector3(basementCenter.x, floorY + 2.4, basementCenter.z),
		new THREE.Vector3(basementCenter.x, floorY + 0.05, basementCenter.z),
		0xffe0b8,
		{ intensity: 2.1, layer: BASEMENT_LIGHT_LAYER },
	);
	shedState.basementFillLight = null;
	shedState.basementCornerLights = [];

	configureShedLightLayers(shed);

	console.log(
		'Shed basement ready — hatch at',
		shedBasementState.hatchCenter.x.toFixed(2),
		shedBasementState.hatchCenter.z.toFixed(2),
	);
}

function placeModelOnGround(model, worldX, worldZ, rotationY = 0) {
	model.rotation.y = rotationY;
	model.updateMatrixWorld(true);
	const box = new THREE.Box3().setFromObject(model);
	const center = box.getCenter(new THREE.Vector3());
	model.position.set(
		worldX - center.x,
		-box.min.y,
		worldZ - center.z,
	);
}

function worldBoxToLocalBox(worldBox, invMatrix, corner = new THREE.Vector3()) {
	const local = new THREE.Box3();
	for (let i = 0; i < 8; i++) {
		corner.set(
			(i & 1) ? worldBox.max.x : worldBox.min.x,
			(i & 2) ? worldBox.max.y : worldBox.min.y,
			(i & 4) ? worldBox.max.z : worldBox.min.z,
		);
		corner.applyMatrix4(invMatrix);
		local.expandByPoint(corner);
	}
	return local;
}

function collectCarBodyLocalBoxes(car, skipPattern) {
	const invMatrix = car.matrixWorld.clone().invert();
	const corner = new THREE.Vector3();
	const boxes = [];
	const merged = new THREE.Box3();

	car.traverse((child) => {
		if (!child.isMesh || child.name.startsWith('CarCollider')) {
			return;
		}
		if (skipPattern.test(child.name)) {
			return;
		}

		const materials = Array.isArray(child.material) ? child.material : [child.material];
		if (materials.some((material) => material?.transparent && material.opacity < 0.6)) {
			return;
		}

		const worldBox = new THREE.Box3().setFromObject(child);
		const size = worldBox.getSize(new THREE.Vector3());
		if (Math.max(size.x, size.y, size.z) < 0.1 || worldBox.max.y < 0.12) {
			return;
		}

		const localBox = worldBoxToLocalBox(worldBox, invMatrix, corner);
		boxes.push(localBox);
		merged.union(localBox);
	});

	return { boxes, merged };
}

function unionFilteredLocalBoxes(boxes, filter) {
	const result = new THREE.Box3();
	for (let i = 0; i < boxes.length; i++) {
		const center = boxes[i].getCenter(new THREE.Vector3());
		if (filter(center, boxes[i])) {
			result.union(boxes[i]);
		}
	}
	return result.isEmpty() ? null : result;
}

function addCarLocalCollider(car, localBox, shrink, standable = false) {
	const center = localBox.getCenter(new THREE.Vector3());
	const size = localBox.getSize(new THREE.Vector3());
	const hull = new THREE.Mesh(new THREE.BoxGeometry(
		Math.max(size.x * shrink.x, 0.05),
		Math.max(size.y * shrink.y, 0.05),
		Math.max(size.z * shrink.z, 0.05),
	));
	hull.name = standable ? 'CarStandSurface' : 'CarCollider';
	hull.visible = false;
	hull.position.copy(center);
	car.add(hull);
	if (standable) {
		standableSurfaces.push({ object: hull });
	} else {
		staticColliders.push({ object: hull });
	}
}

function resolveDriverSeatLocal(car) {
	const skipPattern = /wheel|glass|light|signal|wire|tube|seal|sign|suspension|under|turnsignal|headlight|rearlight/i;
	car.updateMatrixWorld(true);
	const { boxes, merged } = collectCarBodyLocalBoxes(car, skipPattern);
	if (merged.isEmpty()) {
		return;
	}

	carState.hullLocal.copy(merged);

	const wid = merged.max.x - merged.min.x;
	const len = merged.max.z - merged.min.z;
	const hullHeight = merged.max.y - merged.min.y;
	const cz = (merged.min.z + merged.max.z) * 0.5;
	const cx = (merged.min.x + merged.max.x) * 0.5;
	const driverInward = wid * 0.23;

	let floorY = merged.min.y + hullHeight * 0.22;
	let floorSamples = 0;
	for (let i = 0; i < boxes.length; i++) {
		const box = boxes[i];
		const center = box.getCenter(new THREE.Vector3());
		if (
			center.z > cz
			&& center.y < merged.min.y + hullHeight * 0.42
			&& box.max.y - box.min.y < hullHeight * 0.35
		) {
			floorY += box.min.y;
			floorSamples += 1;
		}
	}
	if (floorSamples > 0) {
		floorY /= floorSamples;
	}

	let steeringBox = null;
	for (let i = 0; i < boxes.length; i++) {
		const box = boxes[i];
		const center = box.getCenter(new THREE.Vector3());
		const size = box.getSize(new THREE.Vector3());
		if (
			center.z > merged.min.z + len * 0.34
			&& center.z < merged.min.z + len * 0.72
			&& center.x >= cx - wid * 0.04
			&& center.y > merged.min.y + hullHeight * 0.3
			&& center.y < merged.min.y + hullHeight * 0.62
			&& Math.max(size.x, size.z) < wid * 0.28
			&& size.y < hullHeight * 0.24
		) {
			if (!steeringBox || center.x > steeringBox.getCenter(new THREE.Vector3()).x) {
				steeringBox = box;
			}
		}
	}

	let seatX;
	let seatZ;
	if (steeringBox) {
		const steeringCenter = steeringBox.getCenter(new THREE.Vector3());
		seatX = steeringCenter.x + (steeringCenter.x >= cx ? -driverInward : driverInward);
		seatZ = steeringCenter.z + len * 0.01;
	} else {
		seatX = merged.max.x - wid * 0.42;
		seatZ = merged.min.z + len * 0.58;
	}

	const seatY = floorY + 0.5;

	carState.driverSeatLocal.set(seatX, seatY, seatZ);
	carState.driverEyeLiftLocal = 0.72;
	carState.driverEyeForwardLocal = 0.14;

	carState.entryLocal.set(merged.min.x + wid * 0.14, floorY + 0.05, cz + len * 0.06);
	carState.exitLocal.set(merged.min.x - 0.62, floorY + 0.05, cz + len * 0.06);
}

function getDriverEyeWorld(car, target = carDrivingEye) {
	target.set(
		carState.driverSeatLocal.x,
		carState.driverSeatLocal.y + carState.driverEyeLiftLocal,
		carState.driverSeatLocal.z + carState.driverEyeForwardLocal,
	);
	car.localToWorld(target);
	return target;
}

function getDriverLookDirection(car) {
	carDrivingLookLocal.set(0, 0, 1);
	carDrivingLookEuler.set(carState.driveLookPitch, carState.driveLookYaw, 0);
	carDrivingLookLocal.applyEuler(carDrivingLookEuler);
	carDrivingLookLocal.applyQuaternion(car.quaternion);
	return carDrivingLookDir.copy(carDrivingLookLocal).normalize();
}

function addCarCollider(car) {
	const skipPattern = /wheel|glass|light|signal|wire|tube|seal|sign|suspension|under|turnsignal|headlight|rearlight/i;

	car.updateMatrixWorld(true);
	const { merged } = collectCarBodyLocalBoxes(car, skipPattern);
	if (merged.isEmpty()) {
		return;
	}

	carState.hullLocal.copy(merged);

	addCarLocalCollider(car, merged, { x: 0.97, y: 0.94, z: 0.97 }, false);

	const cx = (merged.min.x + merged.max.x) * 0.5;
	const cz = (merged.min.z + merged.max.z) * 0.5;
	const wid = merged.max.x - merged.min.x;
	const len = merged.max.z - merged.min.z;
	const topY = merged.max.y;
	const roof = new THREE.Box3(
		new THREE.Vector3(cx - wid * 0.34, topY - 0.05, cz - len * 0.34),
		new THREE.Vector3(cx + wid * 0.34, topY - 0.01, cz + len * 0.34),
	);
	addCarLocalCollider(car, roof, { x: 1, y: 1, z: 1 }, true);
}

function parkCarInDriveway(driveway) {
	return new Promise((resolve, reject) => {
		setLoadingStep(5, 0.04);
		const loader = new GLTFLoader();
		loader.load(
			carGlbUrl,
			(gltf) => {
				const car = gltf.scene;
				car.name = 'ParkedCar';
				car.traverse((child) => {
					if (child.isMesh) {
						child.castShadow = true;
						child.receiveShadow = true;
					}
				});

				scene.add(car);
				car.scale.setScalar(0.72);

				const parkRotation = 0;
				car.rotation.y = parkRotation;
				car.updateMatrixWorld(true);

				const carBox = new THREE.Box3().setFromObject(car);
				const carLength = carBox.getSize(new THREE.Vector3()).z;
				const parkX = driveway.centerX;
				const parkZ = driveway.z0 + (driveway.z1 - driveway.z0) * 0.52 - carLength * 0.08;

				placeModelOnGround(car, parkX, parkZ, parkRotation);
				car.position.y += driveway.surfaceY;
				applyEnvironmentToMaterials(car);
				addCarCollider(car);

				carState.root = car;
				carState.groundY = car.position.y;
				carState.wheelMeshes = [];
				car.traverse((child) => {
					if (child.isMesh && /^wheels/i.test(child.name)) {
						carState.wheelMeshes.push(child);
					}
				});

				resolveDriverSeatLocal(car);
				setLoadingStep(5, 1);

				console.log(
					'Car parked on driveway facing north at',
					parkX.toFixed(2),
					parkZ.toFixed(2),
					'— driver seat local',
					carState.driverSeatLocal.toArray().map((v) => v.toFixed(2)),
				);
				resolve();
			},
			(xhr) => applyLoadingProgress(5, xhr),
			(error) => {
				console.warn('Failed to load car model', error);
				setLoadingStep(5, 1);
				resolve();
			},
		);
	});
}

function updateCarInteraction() {
	if (!carState.root || carState.isDriving) {
		carState.canEnter = false;
		return;
	}

	carState.root.updateMatrixWorld(true);
	carState.interactPoint.copy(carState.entryLocal).applyMatrix4(carState.root.matrixWorld);
	carState.interactPoint.y = 0;

	const dx = characterPosition.x - carState.interactPoint.x;
	const dz = characterPosition.z - carState.interactPoint.z;
	carState.canEnter = Math.hypot(dx, dz) <= CAR_INTERACT_DISTANCE;
}

function syncDriverSeatToCharacter() {
	if (!currentVrm || !carState.root) {
		return;
	}

	carDriverSeatWorld.copy(carState.driverSeatLocal);
	carState.root.localToWorld(carDriverSeatWorld);
	characterPosition.x = carDriverSeatWorld.x;
	characterPosition.z = carDriverSeatWorld.z;
	characterElevation = carDriverSeatWorld.y;
	currentVrm.scene.position.set(
		carDriverSeatWorld.x,
		carDriverSeatWorld.y,
		carDriverSeatWorld.z,
	);
	currentVrm.scene.rotation.y = carState.root.rotation.y;
}

function enterCar() {
	if (!carState.root || !carState.canEnter || carState.isDriving) {
		return;
	}

	carState.isDriving = true;
	carState.velocity = 0;
	carState.steerAngle = 0;
	carState.wheelSpin = 0;
	carState.drivingWasFirstPerson = isFirstPerson;
	carState.driveLookYaw = 0;
	carState.driveLookPitch = DEFAULT_DRIVE_LOOK_PITCH;
	carState.driveOrbitYaw = 0;
	carState.driveOrbitPitch = 0;

	if (controls) {
		if (isFirstPerson) {
			controls.minDistance = FIRST_PERSON_DISTANCE;
			controls.maxDistance = FIRST_PERSON_DISTANCE;
			controls.enableZoom = false;
		} else {
			controls.minDistance = 4.5;
			controls.maxDistance = 11;
			controls.enableZoom = true;
		}
	}
	applyCameraLookLimits();

	verticalVelocity = 0;
	isJumping = false;
	jumpCount = 0;

	if (currentVrm) {
		currentVrm.scene.visible = false;
		returnToIdle();
		syncDriverSeatToCharacter();
	}

	applyDrivingCameraFov();
	refreshControlsHint();
}

function exitCar() {
	if (!carState.root || !carState.isDriving) {
		return;
	}

	carState.isDriving = false;
	carState.velocity = 0;
	carState.steerAngle = 0;

	const exitWorld = carState.exitLocal.clone();
	carState.root.localToWorld(exitWorld);
	characterPosition.set(exitWorld.x, 0, exitWorld.z);
	characterElevation = sampleGroundHeight(exitWorld.x, exitWorld.z, 0, 0);

	const settled = resolveCharacterCollisions(characterPosition.x, characterPosition.z);
	characterPosition.x = settled.x;
	characterPosition.z = settled.z;
	characterElevation = sampleGroundHeight(characterPosition.x, characterPosition.z, 0, 0);

	isFirstPerson = carState.drivingWasFirstPerson;
	if (controls) {
		if (isFirstPerson) {
			controls.minDistance = FIRST_PERSON_DISTANCE;
			controls.maxDistance = FIRST_PERSON_DISTANCE;
			controls.enableZoom = false;
		} else {
			controls.minDistance = 2.5;
			controls.maxDistance = 12;
			controls.enableZoom = true;
		}
	}
	applyCameraLookLimits();
	applyDrivingCameraFov();

	if (currentVrm) {
		currentVrm.scene.visible = !isFirstPerson;
		currentVrm.scene.position.set(characterPosition.x, characterElevation, characterPosition.z);
		currentVrm.scene.rotation.y = carState.root.rotation.y;
	}

	refreshControlsHint();
}

function performCharacterRespawn() {
	if (carState.isDriving) {
		exitCar();
	}

	characterPosition.copy(CHARACTER_SPAWN);
	characterElevation = 0;
	verticalVelocity = 0;
	jumpCount = 0;
	isJumping = false;
	ladderDismountActive = false;
	isMoving = false;
	resetCameraKeys();

	if (currentVrm) {
		currentVrm.scene.position.set(CHARACTER_SPAWN.x, 0, CHARACTER_SPAWN.z);
		currentVrm.scene.rotation.y = CHARACTER_SPAWN_FACING_Y;
		currentVrm.scene.visible = !isFirstPerson;
	}

	fadeOverlayToBaseIdle(0.12);
	finalizeCharacterPose();
	setupInitialCameraView();
	refreshControlsHint();
}

function tryToggleCar() {
	if (carState.isDriving) {
		exitCar();
		return;
	}
	if (carState.canEnter) {
		enterCar();
	}
}

function spinCarWheels(delta) {
	if (carState.wheelMeshes.length === 0) {
		return;
	}
	carState.wheelSpin -= carState.velocity * delta * 2.8;
	for (let i = 0; i < carState.wheelMeshes.length; i++) {
		carState.wheelMeshes[i].rotation.x = carState.wheelSpin;
	}
}

function updateDrivingFirstPersonCamera() {
	const car = carState.root;
	getDriverEyeWorld(car, carDrivingEye);
	getDriverLookDirection(car);

	camera.position.copy(carDrivingEye);
	controls.target.copy(carDrivingEye).addScaledVector(carDrivingLookDir, DRIVE_FP_LOOK_DISTANCE);
	camera.lookAt(controls.target);
}

function updateDrivingCamera(delta) {
	if (!carState.root || !controls || !camera) {
		return;
	}

	const car = carState.root;
	const isOrbiting = cameraKeys.left || cameraKeys.right || cameraKeys.up || cameraKeys.down;

	if (isOrbiting) {
		if (isFirstPerson) {
			if (cameraKeys.left) {
				carState.driveLookYaw += CAR_CAMERA_ORBIT_SPEED * delta;
			}
			if (cameraKeys.right) {
				carState.driveLookYaw -= CAR_CAMERA_ORBIT_SPEED * delta;
			}
			if (cameraKeys.up) {
				carState.driveLookPitch += CAR_CAMERA_ORBIT_SPEED * delta * 0.65;
			}
			if (cameraKeys.down) {
				carState.driveLookPitch -= CAR_CAMERA_ORBIT_SPEED * delta * 0.65;
			}
		} else {
			if (cameraKeys.left) {
				carState.driveOrbitYaw += CAR_CAMERA_ORBIT_SPEED * delta;
			}
			if (cameraKeys.right) {
				carState.driveOrbitYaw -= CAR_CAMERA_ORBIT_SPEED * delta;
			}
			if (cameraKeys.up) {
				carState.driveOrbitPitch += CAR_CAMERA_ORBIT_SPEED * delta * 0.55;
			}
			if (cameraKeys.down) {
				carState.driveOrbitPitch -= CAR_CAMERA_ORBIT_SPEED * delta * 0.55;
			}
		}
	} else if (!isFirstPerson) {
		carState.driveOrbitYaw = lerpAngle(
			carState.driveOrbitYaw,
			0,
			Math.min(1, delta * 3.5),
		);
		carState.driveOrbitPitch = THREE.MathUtils.lerp(
			carState.driveOrbitPitch,
			0,
			Math.min(1, delta * 4),
		);
	}

	if (isFirstPerson) {
		carState.driveLookPitch = THREE.MathUtils.clamp(
			carState.driveLookPitch,
			-0.45,
			0.35,
		);
		updateDrivingFirstPersonCamera();
		return;
	}

	carState.driveOrbitYaw = THREE.MathUtils.clamp(carState.driveOrbitYaw, -1.1, 1.1);
	carState.driveOrbitPitch = THREE.MathUtils.clamp(carState.driveOrbitPitch, -0.35, 0.45);

	carCameraTarget.set(car.position.x, car.position.y + 1.2, car.position.z);

	const dist = DRIVE_TP_DISTANCE;
	const cosPitch = Math.cos(carState.driveOrbitPitch);
	carChaseLocalOffset.set(
		Math.sin(carState.driveOrbitYaw) * dist * cosPitch,
		DRIVE_TP_HEIGHT + Math.sin(carState.driveOrbitPitch) * 2.2,
		-Math.cos(carState.driveOrbitYaw) * dist * cosPitch,
	);
	carChaseLocalOffset.applyQuaternion(car.quaternion);
	carCameraDesired.copy(carCameraTarget).add(carChaseLocalOffset);

	const blend = 1 - Math.exp(-8 * delta);
	camera.position.lerp(carCameraDesired, blend);
	controls.target.lerp(carCameraTarget, blend);
	camera.lookAt(controls.target);
}

function updateCarDriving(delta) {
	if (!carState.isDriving || !carState.root) {
		return;
	}

	const car = carState.root;
	let throttle = 0;
	if (keys.forward) {
		throttle += 1;
	}
	if (keys.back) {
		throttle -= 1;
	}

	if (throttle > 0) {
		carState.velocity += carState.acceleration * delta;
	} else if (throttle < 0) {
		if (carState.velocity > 0.6) {
			carState.velocity -= carState.brakeForce * delta;
		} else {
			carState.velocity -= carState.acceleration * delta;
		}
	} else {
		const frictionStep = carState.friction * delta;
		if (Math.abs(carState.velocity) <= frictionStep) {
			carState.velocity = 0;
		} else {
			carState.velocity -= Math.sign(carState.velocity) * frictionStep;
		}
	}

	carState.velocity = THREE.MathUtils.clamp(
		carState.velocity,
		-carState.maxSpeed * 0.45,
		carState.maxSpeed,
	);

	if (keys.left) {
		carState.steerAngle -= carState.steerSpeed * delta;
	}
	if (keys.right) {
		carState.steerAngle += carState.steerSpeed * delta;
	}
	if (!keys.left && !keys.right) {
		carState.steerAngle = THREE.MathUtils.lerp(carState.steerAngle, 0, Math.min(1, delta * 6));
	}
	carState.steerAngle = THREE.MathUtils.clamp(carState.steerAngle, -0.88, 0.88);

	if (Math.abs(carState.velocity) > 0.08 && Math.abs(carState.steerAngle) > 0.01) {
		car.rotation.y -= carState.steerAngle * carState.velocity * 0.21 * delta;
	}

	if (Math.abs(carState.velocity) > 0.02) {
		carForward.set(0, 0, 1).applyQuaternion(car.quaternion);
		carForward.y = 0;
		carForward.normalize();

		const moveSteps = 4;
		const stepScale = delta / moveSteps;
		let blocked = false;

		for (let step = 0; step < moveSteps; step++) {
			const prevX = car.position.x;
			const prevZ = car.position.z;
			carMoveDelta.copy(carForward).multiplyScalar(carState.velocity * stepScale);
			car.position.x += carMoveDelta.x;
			car.position.z += carMoveDelta.z;

			const resolved = resolveVehicleCollisions(car);
			car.position.x = resolved.x;
			car.position.z = resolved.z;
			car.position.y = carState.groundY;

			const moved = Math.hypot(car.position.x - prevX, car.position.z - prevZ);
			const expected = Math.abs(carState.velocity * stepScale);
			if (moved < expected * 0.35) {
				blocked = true;
			}
		}

		if (blocked) {
			carState.velocity *= 0.25;
		}
	}

	syncDriverSeatToCharacter();
	spinCarWheels(delta);
	updateDrivingCamera(delta);
}

function tryToggleShedDoor() {
	if (!shedState.doorPivot || !shedState.canInteract) {
		return;
	}

	shedState.doorOpen = !shedState.doorOpen;
	shedState.doorTargetAngle = shedState.doorOpen ? DOOR_OPEN_ANGLE : 0;
}

function createCloud(x, y, z, scale, variant = 0) {
	const group = new THREE.Group();
	const cloudUniforms = {
		uTime: { value: Math.random() * 10 },
		uColor: { value: new THREE.Color(variant === 0 ? 0xffffff : 0xf0f4f8) },
		uShadowColor: { value: new THREE.Color(0xc8d4e0) },
		uSunColor: { value: new THREE.Color(0xfff0cc) },
		uSunDirection: { value: sunDirection.clone() },
	};
	const cloudMaterial = new THREE.ShaderMaterial({
		uniforms: cloudUniforms,
		transparent: true,
		depthWrite: false,
		vertexShader: `
			varying vec3 vNormal;
			varying vec3 vWorldPos;
			void main() {
				vNormal = normalize(normalMatrix * normal);
				vec4 worldPosition = modelMatrix * vec4(position, 1.0);
				vWorldPos = worldPosition.xyz;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}
		`,
		fragmentShader: `
			uniform float uTime;
			uniform vec3 uColor;
			uniform vec3 uShadowColor;
			uniform vec3 uSunColor;
			uniform vec3 uSunDirection;
			varying vec3 vNormal;
			varying vec3 vWorldPos;
			float hash(vec2 p) {
				return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
			}
			void main() {
				vec3 viewDir = normalize(cameraPosition - vWorldPos);
				vec3 sunDir = normalize(uSunDirection);
				float sunLit = max(dot(vNormal, sunDir), 0.0);
				float rim = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.5);
				float noise = hash(vWorldPos.xz * 0.8 + uTime * 0.04) * 0.08;
				vec3 base = mix(uShadowColor, uColor, 0.55 + sunLit * 0.45 + noise);
				base += uSunColor * pow(sunLit, 2.8) * 0.1;
				base += vec3(1.0) * rim * 0.18;
				float alpha = 0.62 + sunLit * 0.18 + rim * 0.15;
				gl_FragColor = vec4(base, alpha);
			}
		`,
	});
	const puffSets = [
		[
			[0, 0, 0, 0.62],
			[0.52, 0.1, 0.06, 0.48],
			[-0.46, 0.06, 0.12, 0.44],
			[0.18, 0.14, -0.38, 0.4],
			[-0.22, 0.12, -0.28, 0.38],
			[0.6, 0.04, -0.18, 0.34],
			[-0.08, 0.18, 0.28, 0.32],
			[0.32, -0.04, 0.22, 0.28],
		],
		[
			[0, 0.05, 0, 0.58],
			[0.4, 0.12, -0.1, 0.46],
			[-0.38, 0.08, 0.15, 0.42],
			[0.12, 0.2, 0.35, 0.36],
			[-0.15, 0.15, -0.32, 0.34],
			[0.55, 0.06, 0.2, 0.3],
			[-0.5, 0.02, -0.12, 0.28],
		],
	];
	const puffPositions = puffSets[variant % puffSets.length];

	for (const [px, py, pz, radius] of puffPositions) {
		const puff = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), cloudMaterial);
		puff.position.set(px, py, pz);
		group.add(puff);
	}

	group.position.set(x, y, z);
	group.scale.setScalar(scale);
	group.userData.cloudUniforms = cloudUniforms;
	scene.add(group);
	clouds.push(group);
}

function createSceneClouds() {
	// Low-lying volumetric clouds removed — sky is handled by the shader dome.
}

function setupSceneEnvironment() {
	const pmremGenerator = new THREE.PMREMGenerator(renderer);
	pmremGenerator.compileEquirectangularShader();
	sceneEnvironment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
	scene.environment = sceneEnvironment;
	scene.environmentIntensity = 0.14;
	pmremGenerator.dispose();
}

function applyEnvironmentToMaterials(root) {
	root.traverse((object) => {
		if (!object.isMesh) {
			return;
		}
		const materials = Array.isArray(object.material) ? object.material : [object.material];
		for (const material of materials) {
			if (material?.isMeshPhysicalMaterial || material?.isMeshStandardMaterial) {
				if (material.userData?.noEnvMap) {
					material.envMap = null;
					material.envMapIntensity = 0;
					material.needsUpdate = true;
					continue;
				}
				material.envMap = sceneEnvironment;
				material.envMapIntensity = material.userData?.envMapIntensity ?? 0.14;
				material.needsUpdate = true;
			}
		}
	});
}

function createPostProcessing() {
	composer = new EffectComposer(renderer);
	composer.addPass(new RenderPass(scene, camera));
	ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight, 24);
	ssaoPass.kernelRadius = 6;
	ssaoPass.minDistance = 0.004;
	ssaoPass.maxDistance = 0.09;
	composer.addPass(ssaoPass);
	bloomPass = new UnrealBloomPass(
		new THREE.Vector2(window.innerWidth, window.innerHeight),
		0.12,
		0.28,
		0.94,
	);
	composer.addPass(bloomPass);
	composer.addPass(new OutputPass());
}

function createDaytimeLighting() {
	ambientLight = new THREE.AmbientLight(0xf0f4ec, 0.42);
	scene.add(ambientLight);

	hemisphereLight = new THREE.HemisphereLight(0xc8dff5, 0x5a8838, 1.02);
	hemisphereLight.position.set(0, 20, 0);
	scene.add(hemisphereLight);

	sunLight = new THREE.DirectionalLight(0xfff0d8, 2.35);
	sunLight.position.copy(sunDirection.clone().multiplyScalar(18));
	sunLight.castShadow = true;
	sunLight.shadow.mapSize.set(4096, 4096);
	sunLight.shadow.camera.near = 0.5;
	sunLight.shadow.camera.far = 55;
	sunLight.shadow.camera.left = -22;
	sunLight.shadow.camera.right = 22;
	sunLight.shadow.camera.top = 22;
	sunLight.shadow.camera.bottom = -22;
	sunLight.shadow.bias = -0.00008;
	sunLight.shadow.normalBias = 0.024;
	sunLight.shadow.radius = 2.5;
	scene.add(sunLight);

	fillLight = new THREE.DirectionalLight(0xe8f0ff, 0.62);
	fillLight.position.set(-6, 8, -5);
	scene.add(fillLight);

	bounceLight = new THREE.PointLight(0xfff6e8, 0.42, 32);
	bounceLight.position.set(0, 1.8, 1);
	scene.add(bounceLight);

	moonLight = new THREE.DirectionalLight(0xb8c8ff, 0);
	moonLight.position.copy(moonDirection.clone().multiplyScalar(20));
	moonLight.castShadow = true;
	moonLight.shadow.mapSize.set(2048, 2048);
	moonLight.shadow.camera.near = 0.5;
	moonLight.shadow.camera.far = 55;
	moonLight.shadow.camera.left = -22;
	moonLight.shadow.camera.right = 22;
	moonLight.shadow.camera.top = 22;
	moonLight.shadow.camera.bottom = -22;
	moonLight.shadow.bias = -0.00012;
	moonLight.shadow.normalBias = 0.03;
	moonLight.shadow.radius = 3.2;
	scene.add(moonLight);

	moonFillLight = new THREE.HemisphereLight(0x6a78a8, 0x182018, 0);
	moonFillLight.position.set(0, 20, 0);
	scene.add(moonFillLight);
}

function updateShedNightLights() {
	if (shedState.indoorBulbLight) {
		shedState.indoorBulbLight.intensity = 2.4;
	}
	if (shedState.indoorFillLight) {
		shedState.indoorFillLight.intensity = 1.05;
	}
	if (shedState.indoorBulbMesh?.material) {
		shedState.indoorBulbMesh.material.emissiveIntensity = 1.1;
	}

	if (shedState.outdoorDoorLight) {
		shedState.outdoorDoorLight.intensity = 1.35;
	}
	if (shedState.outdoorDoorBulb?.material) {
		shedState.outdoorDoorBulb.material.emissiveIntensity = 0.75;
	}

	if (shedState.basementBulbLight) {
		shedState.basementBulbLight.intensity = 2.1;
	}
	const basementBulbMesh = shedState.basementLight?.getObjectByName('BulbGlass');
	if (basementBulbMesh?.material) {
		basementBulbMesh.material.emissiveIntensity = 1.0;
	}
}

function applyTimeOfDayBlend(nightAmount) {
	const night = THREE.MathUtils.clamp(nightAmount, 0, 1);
	timeOfDayState.blend = night;

	if (skyUniforms) {
		skyUniforms.uNightMix.value = night;
	}

	if (sunLight) {
		sunLight.intensity = THREE.MathUtils.lerp(2.35, 0.02, night);
		sunLight.castShadow = night < 0.45;
	}
	if (moonLight) {
		moonLight.intensity = THREE.MathUtils.lerp(0, 0.92, night);
		moonLight.castShadow = night > 0.55;
	}
	if (ambientLight) {
		ambientLight.color.setHex(0xf0f4ec).lerp(new THREE.Color(0x8890b0), night);
		ambientLight.intensity = THREE.MathUtils.lerp(0.42, 0.18, night);
	}
	if (hemisphereLight) {
		hemisphereLight.color.setHex(0xc8dff5).lerp(new THREE.Color(0x7888b8), night);
		hemisphereLight.groundColor.setHex(0x5a8838).lerp(new THREE.Color(0x1a2818), night);
		hemisphereLight.intensity = THREE.MathUtils.lerp(1.02, 0.34, night);
	}
	if (moonFillLight) {
		moonFillLight.intensity = THREE.MathUtils.lerp(0, 0.48, night);
	}
	if (fillLight) {
		fillLight.intensity = THREE.MathUtils.lerp(0.62, 0.08, night);
	}
	if (bounceLight) {
		bounceLight.intensity = THREE.MathUtils.lerp(0.42, 0.06, night);
	}

	if (scene?.fog) {
		scene.fog.color.setHex(0xd4ebff).lerp(new THREE.Color(0x0a1020), night);
		scene.fog.density = THREE.MathUtils.lerp(0.0054, 0.0072, night);
	}

	if (renderer) {
		renderer.setClearColor(new THREE.Color(0xdaf0ff).lerp(new THREE.Color(0x080c18), night));
		renderer.toneMappingExposure = THREE.MathUtils.lerp(1.08, 0.62, night);
	}

	if (bloomPass) {
		bloomPass.strength = THREE.MathUtils.lerp(0.12, 0.04, night);
	}

	if (rockUniforms) {
		rockUniforms.uSunDirection.value.copy(sunDirection).lerp(moonDirection, night).normalize();
	}

	updateShedNightLights(Math.max(night, timeOfDayState.targetNight));
}

function setTimeOfDay(isNight) {
	timeOfDayState.targetNight = isNight ? 1 : 0;
	if (loadingVm) {
		loadingVm.isNight = isNight;
	}
	updateShedNightLights(timeOfDayState.targetNight);
}

function updateTimeOfDay(delta) {
	if (Math.abs(timeOfDayState.blend - timeOfDayState.targetNight) < 0.0001) {
		return;
	}

	let nextBlend = THREE.MathUtils.lerp(
		timeOfDayState.blend,
		timeOfDayState.targetNight,
		Math.min(1, delta * 1.6),
	);
	if (Math.abs(timeOfDayState.targetNight - nextBlend) < 0.001) {
		nextBlend = timeOfDayState.targetNight;
	}
	applyTimeOfDayBlend(nextBlend);
}

function playEmbeddedAnimations(gltf) {
	if (!gltf.animations?.length) {
		return;
	}

	for (const clip of gltf.animations) {
		const action = mixer.clipAction(clip);
		action.stop();
	}

	console.log(`Found ${gltf.animations.length} embedded animation(s); using Mixamo idle as base pose.`);
}

async function loadVRMAAnimation(name, baseUrl) {
	const gltf = await new Promise((resolve, reject) => {
		vrmaLoader.load(
			`${baseUrl}/${name}.vrma`,
			resolve,
			undefined,
			reject,
		);
	});

	const vrmAnimation = gltf.userData.vrmAnimations?.[0];
	if (!vrmAnimation) {
		throw new Error(`No VRMA animation data found in ${name}.vrma`);
	}

	const clip = createVRMAnimationClip(vrmAnimation, currentVrm);
	clip.name = name;
	return clip;
}

function fadeToAction(nextAction, duration = CROSSFADE_DURATION) {
	if (!nextAction) {
		return;
	}

	nextAction.reset();
	nextAction.setEffectiveTimeScale(1);
	nextAction.setEffectiveWeight(1);
	nextAction.play();

	if (overlayAction && overlayAction !== nextAction) {
		overlayAction.crossFadeTo(nextAction, duration, true);
	} else if (baseIdleAction && baseIdleAction !== nextAction && !overlayAction) {
		baseIdleAction.crossFadeTo(nextAction, duration, true);
	}

	overlayAction = nextAction;
}

function fadeOverlayToBaseIdle(duration = CROSSFADE_DURATION) {
	if (!baseIdleAction) {
		return;
	}

	baseIdleAction.enabled = true;
	baseIdleAction.timeScale = 0;
	baseIdleAction.play();

	if (overlayAction) {
		overlayAction.crossFadeTo(baseIdleAction, duration, true);
		overlayAction = null;
	}

	animationMode = 'idle';
}

function ensureBaseIdlePlaying() {
	if (!mixer || !baseIdleAction) {
		return;
	}

	if (!baseIdleAction.isRunning()) {
		baseIdleAction.reset();
		baseIdleAction.time = 0;
		baseIdleAction.timeScale = 0;
		baseIdleAction.setEffectiveWeight(1);
		baseIdleAction.play();
	}

	if (!overlayAction) {
		animationMode = 'idle';
	}
}

function playLocomotion(name) {
	if (!mixer || isJumping) {
		return;
	}

	const clip = locomotionClips[name] || (name === 'Run' ? locomotionClips.Walk : null);

	if (!clip) {
		return;
	}

	if (
		animationMode === 'locomotion'
		&& overlayAction?.isRunning()
		&& overlayAction.getClip().name === name
	) {
		return;
	}

	animationMode = 'locomotion';
	ensureBaseIdlePlaying();

	const nextAction = mixer.clipAction(clip);
	nextAction.setLoop(THREE.LoopRepeat);
	fadeToAction(nextAction);
}

function returnToIdle() {
	if (isMoving || isJumping) {
		return;
	}

	fadeOverlayToBaseIdle();
}

function playJumpAnimation() {
	const clip = locomotionClips.Jump;
	if (!mixer || !clip) {
		return;
	}

	animationMode = 'jump';
	isJumping = true;

	const jumpAction = mixer.clipAction(clip);
	jumpAction.setLoop(THREE.LoopOnce);
	jumpAction.clampWhenFinished = true;
	fadeToAction(jumpAction, 0.12);
}

function resumeLocomotionOrIdle() {
	if (isMoving) {
		playLocomotion(keys.run ? 'Run' : 'Walk');
		return;
	}

	returnToIdle();
}

function tryJump() {
	if (!currentVrm || jumpCount >= MAX_JUMPS || carState.isDriving) {
		return;
	}

	if (tryLadderJumpDown()) {
		playJumpAnimation();
		return;
	}

	jumpCount += 1;
	verticalVelocity = jumpCount === 1 ? JUMP_FORCE : DOUBLE_JUMP_FORCE;
	playJumpAnimation();
}

async function loadLocomotionAnimations() {
	const fbxOptions = {
		rigMap: characterArmatureRigMap,
		hipsBoneName: 'Hips',
	};

	for (const name of ['Walk', 'Run', 'Jump']) {
		try {
			locomotionClips[name] = await loadMixamoAnimation(
				LOCOMOTION_ANIMATION_URLS[name],
				currentVrm,
				{ ...fbxOptions, animationName: name },
			);
		} catch (error) {
			console.warn(`Failed to load locomotion animation: ${name}`, error);
		}
	}

	if (!locomotionClips.Jump) {
		try {
			locomotionClips.Jump = await loadVRMAAnimation('Jump', '/animations');
		} catch (error) {
			console.warn('Failed to load fallback jump animation: Jump.vrma', error);
		}
	}

	console.log('Loaded locomotion animations:', Object.keys(locomotionClips));
}

async function loadIdleAnimation() {
	try {
		const clip = await loadMixamoAnimation(
			LOCOMOTION_ANIMATION_URLS.Idle,
			currentVrm,
			{
				rigMap: characterArmatureRigMap,
				hipsBoneName: 'Hips',
				animationName: 'Idle',
			},
		);
		baseIdleAction = mixer.clipAction(clip);
		baseIdleAction.reset();
		baseIdleAction.setEffectiveWeight(1);
		baseIdleAction.time = 0.02;
		baseIdleAction.timeScale = 0;
		baseIdleAction.play();
		animationMode = 'idle';
		console.log('Idle animation: static standing pose');
	} catch (error) {
		console.warn('Failed to load idle animation', error);
	}
}

function toggleCameraMode() {
	if (!controls) {
		return;
	}

	isFirstPerson = !isFirstPerson;

	if (carState.isDriving && carState.root) {
		if (isFirstPerson) {
			carState.driveLookYaw = 0;
			carState.driveLookPitch = DEFAULT_DRIVE_LOOK_PITCH;
			controls.minDistance = FIRST_PERSON_DISTANCE;
			controls.maxDistance = FIRST_PERSON_DISTANCE;
			controls.enableZoom = false;
		} else {
			carState.driveOrbitYaw = 0;
			carState.driveOrbitPitch = 0;
			controls.minDistance = 4.5;
			controls.maxDistance = 11;
			controls.enableZoom = true;
		}
		if (currentVrm) {
			currentVrm.scene.visible = false;
		}
		applyCameraLookLimits();
		applyDrivingCameraFov();
		return;
	}

	if (isFirstPerson) {
		cameraOrbitOffset.copy(camera.position).sub(controls.target);
		cameraOrbitSpherical.setFromVector3(cameraOrbitOffset);
		controls.minDistance = FIRST_PERSON_DISTANCE;
		controls.maxDistance = FIRST_PERSON_DISTANCE;
		controls.enableZoom = false;
	} else {
		controls.minDistance = 2.5;
		controls.maxDistance = 12;
		controls.enableZoom = true;
		if (cameraOrbitSpherical.radius < 2) {
			cameraOrbitSpherical.radius = THIRD_PERSON_DISTANCE;
		}
		const followTarget = new THREE.Vector3(characterPosition.x, 0.9, characterPosition.z);
		controls.target.copy(followTarget);
		cameraOrbitOffset.setFromSpherical(cameraOrbitSpherical);
		camera.position.copy(followTarget).add(cameraOrbitOffset);
	}

	if (currentVrm) {
		currentVrm.scene.visible = !isFirstPerson;
	}

	applyCameraLookLimits();
}

function updateCameraFollow() {
	if (!controls || !camera) {
		return;
	}

	if (carState.isDriving) {
		return;
	}

	if (isFirstPerson) {
		const eyeY = FIRST_PERSON_EYE_HEIGHT + characterElevation;
		const eyeTarget = new THREE.Vector3(characterPosition.x, eyeY, characterPosition.z);
		controls.target.copy(eyeTarget);
		cameraOrbitSpherical.radius = FIRST_PERSON_DISTANCE;
		cameraOrbitOffset.setFromSpherical(cameraOrbitSpherical);
		camera.position.copy(eyeTarget).add(cameraOrbitOffset);
		return;
	}

	if (currentVrm) {
		currentVrm.scene.visible = true;
	}

	const followTarget = new THREE.Vector3(characterPosition.x, 0.9, characterPosition.z);
	const targetShift = followTarget.clone().sub(controls.target);
	camera.position.add(targetShift);
	controls.target.copy(followTarget);
}

function setupMovementControls() {
	const moveKeyMap = {
		KeyW: 'forward',
		KeyS: 'back',
		KeyA: 'left',
		KeyD: 'right',
	};
	const cameraKeyMap = {
		ArrowUp: 'up',
		ArrowDown: 'down',
		ArrowLeft: 'left',
		ArrowRight: 'right',
	};

	document.addEventListener('keydown', (event) => {
		if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
			keys.run = true;
			return;
		}

		if (event.code === 'Space') {
			if (!event.repeat && !carState.isDriving) {
				tryJump();
			}
			event.preventDefault();
			return;
		}

		if (event.code === 'KeyE') {
			if (!event.repeat) {
				tryToggleShedDoor();
			}
			event.preventDefault();
			return;
		}

		if (event.code === 'KeyF') {
			if (!event.repeat) {
				tryToggleCar();
			}
			event.preventDefault();
			return;
		}

		if (event.code === 'KeyV') {
			if (!event.repeat) {
				toggleCameraMode();
			}
			event.preventDefault();
			return;
		}

		const cameraDirection = cameraKeyMap[event.code];
		if (cameraDirection) {
			cameraKeys[cameraDirection] = true;
			event.preventDefault();
			return;
		}

		const direction = moveKeyMap[event.code];
		if (direction) {
			keys[direction] = true;
			event.preventDefault();
		}
	});

	document.addEventListener('keyup', (event) => {
		if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
			keys.run = false;
			return;
		}

		const cameraDirection = cameraKeyMap[event.code];
		if (cameraDirection) {
			cameraKeys[cameraDirection] = false;
			return;
		}

		const direction = moveKeyMap[event.code];
		if (direction) {
			keys[direction] = false;
		}
	});

	window.addEventListener('blur', resetCameraKeys);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) {
			resetCameraKeys();
		}
	});
}

function updateCameraOrbit(delta) {
	if (!controls || !camera || carState.isDriving) {
		return;
	}

	const isOrbiting = cameraKeys.left || cameraKeys.right || cameraKeys.up || cameraKeys.down;
	if (!isOrbiting) {
		return;
	}

	cameraOrbitOffset.copy(camera.position).sub(controls.target);
	cameraOrbitSpherical.setFromVector3(cameraOrbitOffset);

	const orbitSpeed = carState.isDriving ? CAR_CAMERA_ORBIT_SPEED : CAMERA_ORBIT_SPEED;

	if (cameraKeys.left) {
		cameraOrbitSpherical.theta += orbitSpeed * delta;
	}
	if (cameraKeys.right) {
		cameraOrbitSpherical.theta -= orbitSpeed * delta;
	}
	if (cameraKeys.up) {
		cameraOrbitSpherical.phi -= orbitSpeed * delta;
	}
	if (cameraKeys.down) {
		cameraOrbitSpherical.phi += orbitSpeed * delta;
	}

	cameraOrbitSpherical.phi = THREE.MathUtils.clamp(
		cameraOrbitSpherical.phi,
		controls.minPolarAngle ?? 0.1,
		controls.maxPolarAngle ?? Math.PI * 0.48,
	);
	cameraOrbitSpherical.makeSafe();

	cameraOrbitOffset.setFromSpherical(cameraOrbitSpherical);
	if (isFirstPerson || carState.isDriving) {
		return;
	}
	camera.position.copy(controls.target).add(cameraOrbitOffset);
}

function updateMovement(delta) {
	if (!currentVrm || carState.isDriving) {
		return;
	}

	if (isLadderClimbActive()) {
		updateBasementLadderClimb(delta);
		currentVrm.scene.position.set(
			characterPosition.x,
			characterElevation,
			characterPosition.z,
		);
		return;
	}

	const forward = new THREE.Vector3();
	camera.getWorldDirection(forward);
	forward.y = 0;
	forward.normalize();

	const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
	const moveDirection = new THREE.Vector3();

	if (keys.forward) moveDirection.add(forward);
	if (keys.back) moveDirection.sub(forward);
	if (keys.left) moveDirection.sub(right);
	if (keys.right) moveDirection.add(right);

	const isWalking = moveDirection.lengthSq() > 0;

	if (isWalking) {
		moveDirection.normalize();
		const speed = keys.run ? RUN_SPEED : MOVE_SPEED;
		const prevX = characterPosition.x;
		const prevZ = characterPosition.z;
		const moveX = moveDirection.x * speed * delta;
		const moveZ = moveDirection.z * speed * delta;
		const targetX = prevX + moveX;
		const targetZ = prevZ + moveZ;

		let resolved = resolveCharacterCollisions(targetX, targetZ);
		const movedDist = Math.hypot(resolved.x - prevX, resolved.z - prevZ);
		const desiredDist = Math.hypot(moveX, moveZ);

		if (movedDist < desiredDist * 0.25) {
			const slideX = resolveCharacterCollisions(prevX + moveX, prevZ);
			const slideZ = resolveCharacterCollisions(prevX, prevZ + moveZ);
			const slideXDist = Math.hypot(slideX.x - prevX, slideX.z - prevZ);
			const slideZDist = Math.hypot(slideZ.x - prevX, slideZ.z - prevZ);
			if (slideXDist > slideZDist) {
				resolved = slideX;
			} else if (slideZDist > 0) {
				resolved = slideZ;
			} else {
				resolved = { x: prevX, z: prevZ };
			}
		}

		characterPosition.x = resolved.x;
		characterPosition.z = resolved.z;

		const maxDistance = mountainRingState.walkableRadius;
		const distanceFromCenter = Math.hypot(characterPosition.x, characterPosition.z);
		if (distanceFromCenter > maxDistance) {
			const scale = maxDistance / distanceFromCenter;
			characterPosition.x *= scale;
			characterPosition.z *= scale;
		}

		const clamped = resolveCharacterCollisions(characterPosition.x, characterPosition.z);
		characterPosition.x = clamped.x;
		characterPosition.z = clamped.z;

		const actualMove = new THREE.Vector3(
			characterPosition.x - prevX,
			0,
			characterPosition.z - prevZ,
		);
		if (actualMove.lengthSq() > 1e-6) {
			actualMove.normalize();
			const targetRotation = Math.atan2(actualMove.x, actualMove.z) + Math.PI;
			currentVrm.scene.rotation.y = THREE.MathUtils.lerp(
				currentVrm.scene.rotation.y,
				targetRotation,
				Math.min(1, delta * 12),
			);
		}

		if (!isJumping) {
			playLocomotion(keys.run ? 'Run' : 'Walk');
		}
		isMoving = true;
	} else if (isMoving) {
		isMoving = false;
		if (!isJumping) {
			returnToIdle();
		}
	}

	const groundY = sampleGroundHeight(
		characterPosition.x,
		characterPosition.z,
		characterElevation,
		verticalVelocity,
	);
	if (verticalVelocity !== 0 || characterElevation > groundY + 0.02) {
		verticalVelocity += GRAVITY * delta;
		characterElevation += verticalVelocity * delta;
		resolveShedCeiling();
		resolveBasementCeiling();

		if (characterElevation <= groundY && verticalVelocity <= 0 && (!isInBasement() || groundY < SHED_INTERIOR_FLOOR_Y - 0.2)) {
			characterElevation = groundY;
			verticalVelocity = 0;
			jumpCount = 0;
			isJumping = false;
			resumeLocomotionOrIdle();
		}
	} else if (!isInBasement() || groundY < SHED_INTERIOR_FLOOR_Y - 0.2) {
		characterElevation = groundY;
	}

	currentVrm.scene.position.set(
		characterPosition.x,
		characterElevation,
		characterPosition.z,
	);

	const settled = (isFallingInShedShaft() || isAtHatchOpening())
		? clampToBasementInterior(characterPosition.x, characterPosition.z)
		: resolveCharacterCollisions(characterPosition.x, characterPosition.z);
	characterPosition.x = settled.x;
	characterPosition.z = settled.z;
	currentVrm.scene.position.x = settled.x;
	currentVrm.scene.position.z = settled.z;
}

// The actual function for window resize
function onWindowResize() {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.setSize(window.innerWidth, window.innerHeight);
	if (composer) {
		composer.setSize(window.innerWidth, window.innerHeight);
	}
	if (ssaoPass) {
		ssaoPass.setSize(window.innerWidth, window.innerHeight);
	}
}
// Animation function (Temporarily Removed)
function animate() {
	requestAnimationFrame(animate);
	const delta = clock.getDelta();
	const time = clock.getElapsedTime();
	if (skyUniforms) {
		skyUniforms.uTime.value = time;
		skyUniforms.sunDirection.value.copy(sunDirection);
		skyUniforms.moonDirection.value.copy(moonDirection);
	}
	if (grassUniforms) {
		grassUniforms.uTime.value = time;
	}
	rockUniforms.uTime.value = time;
	rockUniforms.uSunDirection.value.copy(sunDirection);
	if (!carState.isDriving) {
		updateCameraOrbit(delta);
	}
	updateCameraFollow();
	updateShedDoor(delta);
	updateCarInteraction();
	updateCarDriving(delta);
	refreshControlsHint();
	if (currentVrm) {
		currentVrm.update(delta);
	}
	updateMovement(delta);
	updateCompass();
	updateBasementLightingContext();
	updateShedInteriorLightingContext();
	updateShedNightLights();
	updateTimeOfDay(delta);
	if (mixer) {
		mixer.update(delta);
	}
	if (!carState.isDriving) {
		controls.update(); // To support "damping"
		cameraOrbitOffset.copy(camera.position).sub(controls.target);
		cameraOrbitSpherical.setFromVector3(cameraOrbitOffset);
	}
	if (composer) {
		composer.render();
	} else {
		renderer.render(scene, camera);
	}
}

// This is the GLTF/GLB viewer
// ########################################################################

/*
let camera, scene, renderer;

init();
render();

function init() {      
	const container = document.createElement( 'div' );
  	container.setAttribute("class", "content");
	document.body.appendChild( container );

	camera = new THREE.PerspectiveCamera( 45, window.innerWidth / window.innerHeight, 0.25, 20 );
	camera.position.set( -5, 1.5, 5 );

	scene = new THREE.Scene();

	const modelUrl = 'https://psgx2-yiaaa-aaaam-qba7a-cai.raw.icp0.io/Astronaut-GLB.glb';

	const loader = new GLTFLoader();
	loader.load( modelUrl, function ( gltf ) {
    gltf.scene.traverse( function ( child ) {
      if ( child.isMesh ) {
              
      }
    });

	// Attempting to establish animations

	const modelMixer = new AnimationMixer(gltf.scene);
	const animations = [];
	const idleAnimation = animations[0];
	const timer = setInterval(() => {
		modelMixer.update(1/30);
	}, 1000/30);

	// End of animation code
  	scene.add( gltf.scene );
  	console.log("GLTF NFT loaded successfully!");
  	render();
  	});
        
	renderer = new THREE.WebGLRenderer( { antialias: true, alpha: true } );
	renderer.setPixelRatio( window.devicePixelRatio );
	renderer.setSize( window.innerWidth, window.innerHeight );
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1;
	renderer.outputEncoding = THREE.sRGBEncoding;
  	renderer.setClearColor( 0xffffff, 0 );
	container.appendChild( renderer.domElement );

	const controls = new OrbitControls( camera, renderer.domElement );
	controls.addEventListener( 'change', render ); // use if there is no animation loop
	controls.minDistance = 2;
	controls.maxDistance = 10;
	controls.target.set( 0, 0, - 0.2 );
	controls.update();

  const ambientLight = new THREE.AmbientLight( 0xffcf40, 1 );
  scene.add(ambientLight);
  const pointLight = new THREE.PointLight( 0xffffff, 3 );
  pointLight.position.set(1,5,1);
  scene.add( pointLight );
  console.log(scene);
  console.log(scene.children[0].color);

	window.addEventListener( 'resize', onWindowResize );

}
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
  renderer.setSize( window.innerWidth, window.innerHeight );
  render();
}

function render() {
  renderer.render( scene, camera );
}
*/

// ##########################################################

export default {
	name: 'App',
	components: {},
	data() {
		return {
			showLoader: true,
			exiting: false,
			progress: 0,
			statusText: 'Starting SimpleEngine',
			isNight: false,
		};
	},
	mounted() {
		loadingVm = this;
		bootstrap();
	},
	methods: {
		respawnCharacter() {
			performCharacterRespawn();
		},
		toggleTimeOfDay() {
			this.isNight = !this.isNight;
			setTimeOfDay(this.isNight);
		},
	},
};
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:ital,wght@0,400;0,500;1,400&display=swap');

html {
  background-color: #05080f;
  background-size: cover;
  background-repeat: no-repeat;
  height: 100%;
}
body{  
  overflow: hidden;
  margin: 0;
}
.scene-container {
  position: fixed;
  inset: 0;
}
.content {
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  width: 100%;
  overflow: hidden;
}
.main {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 10;
}

.loading-screen {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2.6rem;
  padding: 2rem;
  color: #f4f7ff;
  pointer-events: auto;
  overflow: hidden;
  transition: opacity 0.75s ease, transform 0.75s ease;
}

.loading-screen__backdrop {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 14%, rgba(88, 130, 255, 0.24), transparent 38%),
    radial-gradient(circle at 84% 78%, rgba(56, 196, 178, 0.18), transparent 34%),
    radial-gradient(circle at 52% 42%, rgba(140, 118, 255, 0.08), transparent 48%),
    linear-gradient(165deg, #03060d 0%, #0a101c 38%, #111827 72%, #0d1422 100%);
}

.loading-screen__aurora {
  position: absolute;
  inset: -10% -20%;
  opacity: 0.55;
  background:
    linear-gradient(
      118deg,
      transparent 18%,
      rgba(46, 196, 142, 0.12) 34%,
      rgba(72, 118, 255, 0.16) 48%,
      rgba(140, 118, 255, 0.1) 62%,
      transparent 78%
    );
  filter: blur(28px);
  animation: loading-aurora-sweep 14s ease-in-out infinite alternate;
  pointer-events: none;
}

@keyframes loading-aurora-sweep {
  from { transform: translate3d(-4%, 2%, 0) rotate(-2deg) scale(1); opacity: 0.42; }
  to { transform: translate3d(5%, -3%, 0) rotate(3deg) scale(1.06); opacity: 0.62; }
}

.loading-screen__particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    radial-gradient(circle, rgba(255, 255, 255, 0.55) 0 1px, transparent 1.5px),
    radial-gradient(circle, rgba(180, 210, 255, 0.45) 0 1px, transparent 1.5px),
    radial-gradient(circle, rgba(120, 220, 200, 0.35) 0 1px, transparent 1.5px);
  background-size: 180px 180px, 240px 240px, 320px 320px;
  background-position: 0 0, 60px 40px, 120px 80px;
  opacity: 0.28;
  animation: loading-particles-drift 22s linear infinite;
  mask-image: radial-gradient(circle at center, black 18%, transparent 82%);
}

@keyframes loading-particles-drift {
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-40px, -28px, 0); }
}

.loading-screen__scanline {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(255, 255, 255, 0.025) 48%,
    transparent 100%
  );
  background-size: 100% 6px;
  opacity: 0.35;
  animation: loading-scanline 8s linear infinite;
}

@keyframes loading-scanline {
  from { background-position: 0 -120%; }
  to { background-position: 0 220%; }
}

.loading-screen__grid {
  position: absolute;
  inset: 0;
  opacity: 0.22;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(circle at center, black 20%, transparent 78%);
}

.loading-screen__vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at center, transparent 42%, rgba(2, 5, 12, 0.72) 100%);
}

.loading-screen--exit {
  opacity: 0;
  transform: scale(1.012);
}

.loading-screen__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(72px);
  pointer-events: none;
  animation: loading-glow-drift 9s ease-in-out infinite alternate;
}

.loading-screen__glow--one {
  width: 300px;
  height: 300px;
  top: 16%;
  left: 12%;
  background: rgba(88, 130, 255, 0.24);
}

.loading-screen__glow--two {
  width: 340px;
  height: 340px;
  right: 8%;
  bottom: 14%;
  background: rgba(64, 196, 170, 0.18);
  animation-delay: -3s;
}

.loading-screen__glow--three {
  width: 220px;
  height: 220px;
  top: 58%;
  left: 46%;
  background: rgba(140, 118, 255, 0.12);
  animation-delay: -5s;
}

@keyframes loading-glow-drift {
  from { transform: translate3d(0, 0, 0) scale(1); }
  to { transform: translate3d(18px, -12px, 0) scale(1.08); }
}

.loading-brand {
  position: relative;
  z-index: 1;
  text-align: center;
  padding: 2rem 2.4rem 1.8rem;
  border-radius: 28px;
  background:
    linear-gradient(165deg, rgba(255, 255, 255, 0.09), rgba(255, 255, 255, 0.02)),
    radial-gradient(circle at 50% 0%, rgba(95, 140, 255, 0.12), transparent 58%);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.34),
    0 0 80px rgba(72, 118, 255, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(16px);
}

.loading-logo-mark {
  position: relative;
  width: 78px;
  height: 78px;
  margin: 0 auto 1.15rem;
  display: grid;
  place-items: center;
}

.loading-orbit {
  position: absolute;
  border-radius: 50%;
  border: 1px solid transparent;
  pointer-events: none;
}

.loading-orbit--outer {
  inset: -18px;
  border-color: rgba(111, 148, 255, 0.22);
  border-top-color: rgba(111, 148, 255, 0.55);
  border-right-color: rgba(103, 212, 195, 0.35);
  animation: loading-orbit-spin 9s linear infinite;
}

.loading-orbit--inner {
  inset: -8px;
  border-color: rgba(255, 255, 255, 0.08);
  border-bottom-color: rgba(140, 118, 255, 0.42);
  animation: loading-orbit-spin 5.5s linear infinite reverse;
}

@keyframes loading-orbit-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.loading-logo-mark__ring {
  position: absolute;
  inset: 0;
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.03));
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  animation: loading-mark-pulse 2.8s ease-in-out infinite;
}

.loading-logo-mark__inner {
  position: relative;
  z-index: 1;
  font: 800 1.35rem/1 'Syne', sans-serif;
  letter-spacing: 0.08em;
  color: #eff4ff;
}

@keyframes loading-mark-pulse {
  0%, 100% { transform: scale(1); box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.18); }
  50% { transform: scale(1.03); box-shadow: 0 22px 48px rgba(72, 118, 255, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.22); }
}

.loading-title {
  margin: 0;
  font: 800 clamp(2.4rem, 6vw, 4.2rem)/0.95 'Syne', sans-serif;
  letter-spacing: -0.03em;
  background: linear-gradient(180deg, #ffffff 0%, #d8e4ff 42%, #9eb8ff 72%, #7a96ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 24px rgba(95, 140, 255, 0.18));
}

.loading-tagline {
  margin: 0.75rem 0 0;
  font: 400 0.92rem/1.5 'DM Sans', sans-serif;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(214, 223, 245, 0.62);
}

.loading-progress-wrap {
  position: relative;
  z-index: 1;
  width: min(480px, 88vw);
  padding: 1.15rem 1.25rem 1rem;
  border-radius: 18px;
  background: rgba(8, 12, 22, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.loading-progress-track {
  height: 9px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.07);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.28);
}

.loading-progress-bar {
  position: relative;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #4f7fff 0%, #5f8cff 18%, #6ecde0 52%, #67d4c3 82%, #8ae8c8 100%);
  box-shadow:
    0 0 22px rgba(95, 140, 255, 0.45),
    inset 0 1px 0 rgba(255, 255, 255, 0.28);
  transition: width 0.32s cubic-bezier(0.22, 1, 0.36, 1);
  overflow: hidden;
}

.loading-progress-shine {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    110deg,
    transparent 18%,
    rgba(255, 255, 255, 0.42) 48%,
    transparent 78%
  );
  transform: translateX(-120%);
  animation: loading-shine 2.4s ease-in-out infinite;
}

@keyframes loading-shine {
  0% { transform: translateX(-120%); }
  55%, 100% { transform: translateX(220%); }
}

.loading-progress-meta {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 0.85rem;
  font: 500 0.84rem/1.4 'DM Sans', sans-serif;
  color: rgba(223, 230, 248, 0.78);
}

.loading-percent {
  font-variant-numeric: tabular-nums;
  color: #dbe4ff;
}

.loading-footer {
  position: relative;
  z-index: 1;
  margin: 0;
  font: 400 0.72rem/1.4 'DM Sans', sans-serif;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(190, 202, 230, 0.42);
}

.loader-fade-enter-active,
.loader-fade-leave-active {
  transition: opacity 0.55s ease;
}

.loader-fade-enter-from,
.loader-fade-leave-to {
  opacity: 0;
}

.overlay-toolbar {
  position: fixed;
  top: 18px;
  left: 18px;
  z-index: 12;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}

.overlay-btn {
  width: 42px;
  height: 42px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: linear-gradient(160deg, rgba(28, 34, 44, 0.82), rgba(12, 16, 22, 0.88));
  color: rgba(236, 242, 255, 0.92);
  cursor: pointer;
  pointer-events: auto;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.24);
  backdrop-filter: blur(10px);
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease, color 0.2s ease;
}

.overlay-btn:hover {
  border-color: rgba(255, 255, 255, 0.26);
  background: linear-gradient(160deg, rgba(38, 46, 58, 0.9), rgba(18, 22, 30, 0.94));
  color: #ffffff;
  transform: translateY(-1px);
}

.overlay-btn:active {
  transform: translateY(0);
}

.overlay-btn__icon {
  width: 20px;
  height: 20px;
}

.controls-hint {
  position: fixed;
  left: 16px;
  bottom: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.55);
  color: #f5f5f5;
  font: 13px/1.4 sans-serif;
  letter-spacing: 0.02em;
  pointer-events: none;
}

.compass {
  position: fixed;
  right: 18px;
  bottom: 18px;
  width: 84px;
  height: 84px;
  pointer-events: none;
}

.compass-face {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background:
    radial-gradient(circle at 35% 28%, rgba(255, 255, 255, 0.14), transparent 42%),
    linear-gradient(160deg, rgba(28, 34, 44, 0.88), rgba(12, 16, 22, 0.92));
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.compass-cardinal {
  position: absolute;
  font: 600 10px/1 sans-serif;
  letter-spacing: 0.08em;
  color: rgba(245, 248, 255, 0.72);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
}

.compass-n {
  top: 7px;
  left: 50%;
  transform: translateX(-50%);
  color: #ffb4a8;
}

.compass-e {
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
}

.compass-s {
  bottom: 7px;
  left: 50%;
  transform: translateX(-50%);
}

.compass-w {
  top: 50%;
  left: 8px;
  transform: translateY(-50%);
}

.compass-needle {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 4px;
  height: 52px;
  transform: translate(-50%, -50%) rotate(0deg);
  transform-origin: 50% 50%;
}

.compass-needle-tip,
.compass-needle-tail {
  position: absolute;
  left: 0;
  width: 100%;
  border-radius: 999px;
}

.compass-needle-tip {
  top: 0;
  height: 50%;
  background: linear-gradient(180deg, #ff6b5a 0%, #d63f34 100%);
  box-shadow: 0 0 6px rgba(255, 90, 70, 0.45);
}

.compass-needle-tail {
  bottom: 0;
  height: 50%;
  background: linear-gradient(180deg, #d8dde8 0%, #8b95a8 100%);
}

.compass-hub {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 9px;
  height: 9px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #fff, #9aa3b3 70%, #5f6775 100%);
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
}

</style>

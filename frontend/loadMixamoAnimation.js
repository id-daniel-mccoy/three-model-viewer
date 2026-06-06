import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { mixamoVRMRigMap } from './mixamoVRMRigMap.js';

export function loadMixamoAnimation(url, vrm, options = {}) {
	const {
		rigMap = mixamoVRMRigMap,
		hipsBoneName = 'mixamorigHips',
		clipName = 'mixamo.com',
		animationName = 'vrmAnimation',
	} = options;

	const loader = new FBXLoader();

	return loader.loadAsync(url).then((asset) => {
		const clip = THREE.AnimationClip.findByName(asset.animations, clipName)
			|| asset.animations[0];

		if (!clip) {
			throw new Error(`No animation clip found in ${url}`);
		}

		const tracks = [];
		const restRotationInverse = new THREE.Quaternion();
		const parentRestWorldRotation = new THREE.Quaternion();
		const _quatA = new THREE.Quaternion();

		const hipsNode = asset.getObjectByName(hipsBoneName);
		const motionHipsHeight = hipsNode?.position.y || 1;
		const vrmHipsHeight = vrm.humanoid.normalizedRestPose.hips.position[1];
		const hipsPositionScale = vrmHipsHeight / motionHipsHeight;

		clip.tracks.forEach((track) => {
			const trackSplitted = track.name.split('.');
			const sourceRigName = trackSplitted[0];
			const vrmBoneName = rigMap[sourceRigName];
			const vrmNodeName = vrm.humanoid?.getNormalizedBoneNode(vrmBoneName)?.name;
			const sourceRigNode = asset.getObjectByName(sourceRigName);

			if (!vrmNodeName || !sourceRigNode) {
				return;
			}

			const propertyName = trackSplitted[1];
			sourceRigNode.getWorldQuaternion(restRotationInverse).invert();
			sourceRigNode.parent.getWorldQuaternion(parentRestWorldRotation);

			if (track instanceof THREE.QuaternionKeyframeTrack) {
				for (let i = 0; i < track.values.length; i += 4) {
					const flatQuaternion = track.values.slice(i, i + 4);
					_quatA.fromArray(flatQuaternion);
					_quatA
						.premultiply(parentRestWorldRotation)
						.multiply(restRotationInverse);
					_quatA.toArray(flatQuaternion);
					flatQuaternion.forEach((value, index) => {
						track.values[index + i] = value;
					});
				}

				tracks.push(
					new THREE.QuaternionKeyframeTrack(
						`${vrmNodeName}.${propertyName}`,
						track.times,
						track.values.map((value, index) => (
							vrm.meta?.metaVersion === '0' && index % 2 === 0 ? -value : value
						)),
					),
				);
			} else if (track instanceof THREE.VectorKeyframeTrack) {
				tracks.push(
					new THREE.VectorKeyframeTrack(
						`${vrmNodeName}.${propertyName}`,
						track.times,
						track.values.map((value, index) => (
							(vrm.meta?.metaVersion === '0' && index % 3 !== 1 ? -value : value) * hipsPositionScale
						)),
					),
				);
			}
		});

		if (!tracks.length) {
			console.warn(`No retargeted tracks for ${url} — check rigMap bone names.`);
		}

		return new THREE.AnimationClip(animationName, clip.duration, tracks);
	});
}

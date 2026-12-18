// One directional map, updated on the game's existing shadow frames. Fitting
// the projection leaves both the light vector and the water highlights alone.
const ShadowRig = (() => {
  const shadow = sun.shadow, ortho = shadow.camera;
  const L = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const centre = new THREE.Vector3();
  let original = null;

  function update() {
    if (!original) {
      const {left, right, top, bottom, near, far} = ortho;
      original = {bounds: {left, right, top, bottom, near, far},
        bias: shadow.bias, normalBias: shadow.normalBias};
    }
    L.subVectors(sun.position, sun.target.position).normalize();
    right.crossVectors(ortho.up, L).normalize();
    up.crossVectors(L, right);
  }

  function beforeRender() {
    const pass = renderer.shadowMap;
    if (!original || !pass.enabled || !(pass.autoUpdate || pass.needsUpdate) ||
        !sun.castShadow || !right.lengthSq()) return;

    // Project the two far screen corners onto ground below the player. From
    // above, the rest of the picture is inside the triangle from those corners
    // to the eye. Its enclosing circle is invariant under yaw and camera shake.
    const zoom = Math.max(.5, G.zoom), height = CAM_OFF.y * zoom, back = CAM_OFF.z * zoom;
    const angle = Math.atan2(height - .6, back);
    const halfFov = Math.atan(1 / camera.projectionMatrix.elements[5]);
    // Keep one stable footprint over the meadow, shores and small rises.
    const ground = Math.max(3, Math.ceil(G.camTarget.y / 3) * 3);
    const distance = (height + ground) / Math.sin(angle - halfFov);
    const far = distance * Math.cos(angle - halfFov);
    const wide = distance * Math.sin(halfFov) * camera.aspect;
    const reach = Math.min(far, (far * far + wide * wide) / (2 * far));
    const yaw = G.camYaw || 0, offset = back - reach;
    const vertical = (12 + ground) * .5; // ground, buildings, trees, and elevated decks
    centre.copy(G.camTarget);
    centre.x += Math.sin(yaw) * offset;
    centre.z += Math.cos(yaw) * offset;
    centre.y += vertical - ground;
    const radius = Math.ceil(Math.hypot(far - reach, wide, vertical) + 2.5);

    // Quantise in world space, then convert back into the light's view. PCFSoft
    // in this renderer has a fixed filter in texels, so the footprint naturally
    // broadens for the wide camera and tightens for the close one.
    const dx = 2 * radius / shadow.mapSize.x, dy = 2 * radius / shadow.mapSize.y;
    const x = Math.round(centre.dot(right) / dx) * dx - sun.position.dot(right);
    const y = Math.round(centre.dot(up) / dy) * dy - sun.position.dot(up);
    ortho.left = x - radius; ortho.right = x + radius;
    ortho.bottom = y - radius; ortho.top = y + radius;
    // The plane perpendicular to the light can extend behind its nominal
    // position. An orthographic box supports this signed near plane and keeps
    // long shadows from clipping when the sun is close to the horizon.
    const depth = sun.position.dot(L) - centre.dot(L);
    ortho.near = depth - radius - 56;
    ortho.far = depth + radius + 12;
    ortho.updateProjectionMatrix();
    const texel = Math.max(dx, dy);
    shadow.normalBias = Math.min(.04, .003 + texel * .68);
    shadow.bias = -(.006 + texel * .21) / (ortho.far - ortho.near);
  }

  function reset() {
    if (!original) return;
    Object.assign(ortho, original.bounds);
    ortho.updateProjectionMatrix();
    shadow.bias = original.bias;
    shadow.normalBias = original.normalBias;
    original = null;
  }

  return {update, beforeRender, reset};
})();

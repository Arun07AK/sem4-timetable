#version 300 es
precision mediump float;
in vec3 tone; in vec3 edge; out vec4 o;
void main() { float a = clamp(min(edge.x + .5, edge.y) - max(edge.x - .5, -edge.y), 0., 1.) * edge.z; o = vec4(tone * a, a); }

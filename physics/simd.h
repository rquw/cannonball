// Small stand-in for Apple's simd library, so the physics builds everywhere (WebAssembly included).
#pragma once
#include <cmath>
#include <cstdint>

typedef float simd_float2 __attribute__((ext_vector_type(2)));
typedef float simd_float3 __attribute__((ext_vector_type(3)));
typedef float simd_float4 __attribute__((ext_vector_type(4)));
struct simd_float3x3 { simd_float3 columns[3]; };
struct simd_float4x4 { simd_float4 columns[4]; };
struct simd_quatf { simd_float4 vector; };
#define SI static inline __attribute__((always_inline))

SI simd_float3 simd_make_float3(float x, float y, float z) { return (simd_float3){x, y, z}; }
SI simd_float4 simd_make_float4(float x, float y, float z, float w) { return (simd_float4){x, y, z, w}; }
SI simd_float4 simd_make_float4(simd_float3 a, float w) { return (simd_float4){a.x, a.y, a.z, w}; }
SI float simd_dot(simd_float3 a, simd_float3 b) { simd_float3 c = a * b; return c.x + c.y + c.z; }
SI float simd_dot(simd_float4 a, simd_float4 b) { simd_float4 c = a * b; return c.x + c.y + c.z + c.w; }
SI simd_float3 simd_cross(simd_float3 a, simd_float3 b) { return (a.zxy * b - a * b.zxy).zxy; }
SI float simd_length_squared(simd_float3 a) { return simd_dot(a, a); }
SI float simd_length(simd_float3 a) { return sqrtf(simd_dot(a, a)); }
SI float simd_distance(simd_float3 a, simd_float3 b) { return simd_length(a - b); }
SI float simd_distance_squared(simd_float3 a, simd_float3 b) { return simd_length_squared(a - b); }
SI simd_float3 simd_normalize(simd_float3 a) { return a / simd_length(a); }
SI simd_float3 simd_abs(simd_float3 a) { return simd_make_float3(fabsf(a.x), fabsf(a.y), fabsf(a.z)); }
SI simd_float3 simd_min(simd_float3 a, simd_float3 b) { return simd_make_float3(fminf(a.x, b.x), fminf(a.y, b.y), fminf(a.z, b.z)); }
SI simd_float3 simd_max(simd_float3 a, simd_float3 b) { return simd_make_float3(fmaxf(a.x, b.x), fmaxf(a.y, b.y), fmaxf(a.z, b.z)); }
SI simd_float3 simd_clamp(simd_float3 a, simd_float3 lo, simd_float3 hi) { return simd_min(simd_max(a, lo), hi); }

SI simd_float3x3 simd_matrix(simd_float3 a, simd_float3 b, simd_float3 c) { return {{a, b, c}}; }
SI simd_float3x3 simd_diagonal_matrix(simd_float3 d) { return {{{d.x, 0, 0}, {0, d.y, 0}, {0, 0, d.z}}}; }
SI simd_float3 simd_mul(const simd_float3x3 &m, simd_float3 v) { return m.columns[0] * v.x + m.columns[1] * v.y + m.columns[2] * v.z; }
SI simd_float3x3 simd_mul(const simd_float3x3 &a, const simd_float3x3 &b) { return {{simd_mul(a, b.columns[0]), simd_mul(a, b.columns[1]), simd_mul(a, b.columns[2])}}; }
SI simd_float3x3 simd_transpose(const simd_float3x3 &m) { return {{{m.columns[0].x, m.columns[1].x, m.columns[2].x}, {m.columns[0].y, m.columns[1].y, m.columns[2].y}, {m.columns[0].z, m.columns[1].z, m.columns[2].z}}}; }
SI simd_float3x3 simd_inverse(const simd_float3x3 &m) {
    simd_float3 a = m.columns[0], b = m.columns[1], c = m.columns[2], x = simd_cross(b, c), y = simd_cross(c, a), z = simd_cross(a, b); float d = 1 / simd_dot(a, x);
    return simd_transpose({{x * d, y * d, z * d}});
}

SI simd_quatf simd_quaternion(float x, float y, float z, float w) { return {simd_make_float4(x, y, z, w)}; }
SI simd_quatf simd_quaternion(float angle, simd_float3 axis) { return {simd_make_float4(axis * sinf(angle * .5f), cosf(angle * .5f))}; }
SI simd_quatf simd_conjugate(simd_quatf q) { return {q.vector * simd_make_float4(-1, -1, -1, 1)}; }
SI simd_quatf simd_normalize(simd_quatf q) { return {q.vector / sqrtf(simd_dot(q.vector, q.vector))}; }
SI simd_quatf simd_mul(simd_quatf p, simd_quatf q) { simd_float3 a = p.vector.xyz, b = q.vector.xyz; float s = p.vector.w, t = q.vector.w; return {simd_make_float4(b * s + a * t + simd_cross(a, b), s * t - simd_dot(a, b))}; }
SI simd_float3 simd_act(simd_quatf q, simd_float3 v) { simd_float3 u = q.vector.xyz, t = simd_cross(u, v) * 2.f; return v + t * q.vector.w + simd_cross(u, t); }
SI simd_float3x3 simd_matrix3x3(simd_quatf q) {
    float x = q.vector.x, y = q.vector.y, z = q.vector.z, w = q.vector.w;
    return {{{1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)}, {2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)}, {2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)}}};
}

/** Compile, link and select a program, or log why it failed. */
export function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(
      gl.getProgramInfoLog(program),
      gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)),
    );
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

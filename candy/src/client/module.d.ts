declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.glb?url' {
  const url: string;
  export default url;
}

declare module '*.webp' {
  const url: string;
  export default url;
}

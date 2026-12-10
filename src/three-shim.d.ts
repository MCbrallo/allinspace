// The bundled `three` (pulled in transitively by react-globe.gl) ships no
// type declarations in this install. We only touch a couple of classes
// (Texture) for the satellite particle sprite, so an ambient module is enough.
declare module 'three';

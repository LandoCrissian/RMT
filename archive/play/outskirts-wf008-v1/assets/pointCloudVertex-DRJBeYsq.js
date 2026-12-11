import{S as e}from"./shaderStore-D7CeNWBX.js";const d="pointCloudVertex",i=`#if defined(POINTSIZE) && !defined(WEBGPU)
gl_PointSize=pointSize;
#endif
`;e.IncludesShadersStore[d]||(e.IncludesShadersStore[d]=i);

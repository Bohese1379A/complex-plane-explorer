// Fourier convention: F(f) = integral x(t) exp(-i 2π f t) dt.
export function sinc(x:number) {
  if(x===0)return 1
  return Math.sin(Math.PI*x)/(Math.PI*x)
}
export function rectangleTransform(amplitude:number,width:number, frequency:number) {
  return amplitude * width * sinc(frequency * width)
}
export function overlapWidth(firstWidth:number, secondWidth:number, shift:number) {
  return Math.max(0, Math.min(firstWidth/2,shift+secondWidth/2)-Math.max(-firstWidth/2,shift-secondWidth/2))
}
export function rectangleConvolution(a:number,widthA:number,b:number,widthB:number,shift:number) {
  return a*b*overlapWidth(widthA,widthB,shift)
}
export function convolutionSpectrum(a:number,widthA:number,b:number,widthB:number,frequency:number) {
  return rectangleTransform(a,widthA,frequency)*rectangleTransform(b,widthB,frequency)
}

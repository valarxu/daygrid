// Optional build tool. Install sharp locally to re-render the PNGs from the original pixel artwork.
const sharp = require('sharp')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
async function render() {
  for (const size of [180,192,512]) {
    const file = size===180 ? 'apple-touch-icon.png' : 'assets/icon-' + size + '.png'
    await sharp(path.join(root, 'assets/daygrid.svg')).resize(size,size,{kernel:'nearest'})
      .removeAlpha().png({compressionLevel:9}).toFile(path.join(root,file))
  }
}
render().catch(error=>{console.error(error);process.exitCode=1})

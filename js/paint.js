// 同一条遮罩路径支持二次曲线和可调的三次曲线。
class SmoothCorners {
  static get inputProperties () {
    return ['--smooth-level']
  }

  paint (ctx, { width, height }, properties) {
    const radius = parseInt(properties.get('--smooth-level').toString(), 10)
    const path = new Path2D()
    path.moveTo(radius, 0)
    path.lineTo(width - radius, 0)
    this.corner(path, width, 0, -radius, radius, properties)
    path.lineTo(width, height - radius)
    this.corner(path, width, height, -radius, -radius, properties, true)
    path.lineTo(radius, height)
    this.corner(path, 0, height, radius, -radius, properties)
    path.lineTo(0, radius)
    this.corner(path, 0, 0, radius, radius, properties, true)
    ctx.fill(path)
  }

  corner (path, x, y, dx, dy, properties, vertical) {
    path.quadraticCurveTo(x, y, vertical ? x + dx : x, vertical ? y : y + dy)
  }
}

class SmoothCorners3 extends SmoothCorners {
  static get inputProperties () {
    return ['--smooth-level', '--over-level']
  }

  corner (path, x, y, dx, dy, properties, vertical) {
    const scale = 1 - parseFloat(properties.get('--over-level').toString())
    const horizontalX = x + scale * dx
    const verticalY = y + scale * dy
    if (vertical) path.bezierCurveTo(x, verticalY, horizontalX, y, x + dx, y)
    else path.bezierCurveTo(horizontalX, y, x, verticalY, x, y + dy)
  }
}

registerPaint('smooth-corners', SmoothCorners)
registerPaint('smooth-corners-3', SmoothCorners3)

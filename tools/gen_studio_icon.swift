#!/usr/bin/env swift
import AppKit
import Foundation

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: gen_studio_icon.swift <out_png_path>\n", stderr)
    exit(1)
}
let outPath = CommandLine.arguments[1]
let size = 1024
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: size,
    pixelsHigh: size,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
)!

NSGraphicsContext.saveGraphicsState()
let ctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.current = ctx
let cg = ctx.cgContext

let full = CGRect(x: 0, y: 0, width: size, height: size)
let pad: CGFloat = 96
let box = full.insetBy(dx: pad, dy: pad)
let radius: CGFloat = 192

// Drop shadow
cg.saveGState()
cg.setShadow(offset: CGSize(width: 0, height: -18), blur: 38, color: NSColor.black.withAlphaComponent(0.45).cgColor)
let bgPath = NSBezierPath(roundedRect: box, xRadius: radius, yRadius: radius)
NSColor(calibratedRed: 0.08, green: 0.10, blue: 0.16, alpha: 1.0).setFill()
bgPath.fill()
cg.restoreGState()

// Deep slate gradient background clipped to squircle
cg.saveGState()
bgPath.addClip()
let bgGrad = NSGradient(colors: [
    NSColor(calibratedRed: 0.12, green: 0.15, blue: 0.24, alpha: 1.0),
    NSColor(calibratedRed: 0.06, green: 0.08, blue: 0.13, alpha: 1.0)
])!
bgGrad.draw(in: box, angle: -65)

// Soft diagonal glow
let glowRect = CGRect(x: box.minX - 60, y: box.midY - 80, width: box.width + 120, height: box.height * 0.75)
let glowGrad = NSGradient(colors: [
    NSColor(calibratedRed: 1.00, green: 0.42, blue: 0.32, alpha: 0.22),
    NSColor(calibratedRed: 0.49, green: 0.23, blue: 0.93, alpha: 0.16),
    NSColor.clear
])!
glowGrad.draw(in: NSBezierPath(ovalIn: glowRect), relativeCenterPosition: NSPoint(x: 0, y: 0))
cg.restoreGState()

// Inner subtle metallic rim
let rimPath = NSBezierPath(roundedRect: box.insetBy(dx: 4, dy: 4), xRadius: radius - 4, yRadius: radius - 4)
rimPath.lineWidth = 8
NSColor(calibratedRed: 0.30, green: 0.88, blue: 0.75, alpha: 0.45).setStroke()
rimPath.stroke()

// Center rounded coral->purple badge
let badge = CGRect(x: 248, y: 248, width: 528, height: 528)
let badgePath = NSBezierPath(roundedRect: badge, xRadius: 132, yRadius: 132)
cg.saveGState()
cg.setShadow(offset: CGSize(width: 0, height: -10), blur: 24, color: NSColor.black.withAlphaComponent(0.4).cgColor)
badgePath.fill()
cg.restoreGState()

cg.saveGState()
badgePath.addClip()
let bGrad = NSGradient(colors: [
    NSColor(calibratedRed: 1.00, green: 0.42, blue: 0.32, alpha: 1.0),
    NSColor(calibratedRed: 0.65, green: 0.35, blue: 0.96, alpha: 1.0)
])!
bGrad.draw(in: badge, angle: -45)
cg.restoreGState()

// Stylized "S" glyph + small teal code dot
let font = NSFont.systemFont(ofSize: 390, weight: .heavy)
let attrs: [NSAttributedString.Key: Any] = [
    .font: font,
    .foregroundColor: NSColor.white
]
let sStr = NSAttributedString(string: "S", attributes: attrs)
let sSize = sStr.size()
let sPoint = NSPoint(x: (CGFloat(size) - sSize.width) / 2.0, y: (CGFloat(size) - sSize.height) / 2.0 - 6.0)
sStr.draw(at: sPoint)

let dotRect = CGRect(x: 684, y: 240, width: 88, height: 88)
let dotPath = NSBezierPath(ovalIn: dotRect)
NSColor(calibratedRed: 0.29, green: 0.88, blue: 0.75, alpha: 1.0).setFill()
dotPath.fill()
NSColor(calibratedRed: 0.08, green: 0.10, blue: 0.16, alpha: 1.0).setStroke()
dotPath.lineWidth = 10
dotPath.stroke()

NSGraphicsContext.restoreGraphicsState()

guard let png = rep.representation(using: .png, properties: [:]) else {
    fputs("Failed to encode PNG\n", stderr)
    exit(1)
}
try png.write(to: URL(fileURLWithPath: outPath))
print("Generated " + outPath)

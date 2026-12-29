import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

const DEFAULT_RELEASE_APK_URL =
  'https://github.com/medtraie/fleet-management/releases/download/driver-latest/SFTM-Driver.apk';

export async function GET() {
  const localApkPath = path.join(process.cwd(), 'public', 'downloads', 'SFTM-Driver.apk');

  if (fs.existsSync(localApkPath)) {
    const fileBuffer = fs.readFileSync(localApkPath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="SFTM-Driver.apk"',
        'Content-Length': String(fileBuffer.length),
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const targetUrl = process.env.DRIVER_APK_URL || DEFAULT_RELEASE_APK_URL;
  return NextResponse.redirect(targetUrl, 302);
}

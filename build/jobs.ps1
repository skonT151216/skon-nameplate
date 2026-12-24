# 프린터 대기열에 들어간 작업의 용지 설정(DEVMODE)을 읽는다. dmPaperSize 9 = 표준 A4
param([string]$Printer)
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Jobs {
  [DllImport("winspool.drv", CharSet=CharSet.Unicode, SetLastError=true)] static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", CharSet=CharSet.Unicode, SetLastError=true)] static extern bool EnumJobs(IntPtr h, uint f, uint n, uint l, IntPtr b, uint c, out uint need, out uint ret);
  [DllImport("winspool.drv")] static extern bool ClosePrinter(IntPtr h);
  public static List<string> List(string n) {
    var r = new List<string>(); IntPtr h; if (!OpenPrinter(n, out h, IntPtr.Zero)) return r;
    uint need, cnt; EnumJobs(h, 0, 50, 2, IntPtr.Zero, 0, out need, out cnt); if (need == 0) { ClosePrinter(h); return r; }
    IntPtr b = Marshal.AllocHGlobal((int)need);
    if (EnumJobs(h, 0, 50, 2, b, need, out need, out cnt)) {
      for (int i = 0; i < cnt; i++) {
        IntPtr p = IntPtr.Add(b, i * 160); IntPtr dev = Marshal.ReadIntPtr(p, IntPtr.Size * 10);
        if (dev == IntPtr.Zero) { r.Add("job " + Marshal.ReadInt32(p) + " no devmode"); continue; }
        int f = Marshal.ReadInt32(dev, 72);
        r.Add("job " + Marshal.ReadInt32(p) + " paper=" + Marshal.ReadInt16(dev, 78) + " length=" + Marshal.ReadInt16(dev, 80) + " width=" + Marshal.ReadInt16(dev, 82) + " customSize=" + ((f & 0xC) != 0));
      }
    }
    Marshal.FreeHGlobal(b); ClosePrinter(h); return r;
  }
}
"@
[Jobs]::List($Printer)

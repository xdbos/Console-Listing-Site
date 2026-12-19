// Source of "Update prices.exe": double-click to run publish.js. Build it with:
// C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /out:"Update prices.exe" update-prices.cs
using System;
using System.Diagnostics;
using System.IO;

static class UpdatePrices
{
    static int Main()
    {
        Console.Title = "Update console prices";
        int code = Run();
        Console.WriteLine();
        Console.WriteLine(code == 0 ? "Done." : "The update did not finish. The reason is shown above.");
        if (!Console.IsInputRedirected)
        {
            Console.WriteLine("Press any key to close.");
            Console.ReadKey(true);
        }
        return code;
    }

    static int Run()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        if (!File.Exists(Path.Combine(dir, "publish.js")))
        {
            Console.WriteLine("Keep this program in the ConsoleListingSite folder. For the desktop, make a shortcut to it.");
            return 1;
        }
        Console.WriteLine("Checking Skelbiu, Pigu, Gameroom and Kinect. This takes about two minutes.");
        Console.WriteLine();
        try
        {
            var info = new ProcessStartInfo("node", "publish.js") { WorkingDirectory = dir, UseShellExecute = false };
            using (var p = Process.Start(info))
            {
                p.WaitForExit();
                return p.ExitCode;
            }
        }
        catch (System.ComponentModel.Win32Exception)
        {
            Console.WriteLine("Node.js was not found. Install it from nodejs.org, then try again.");
            return 1;
        }
    }
}

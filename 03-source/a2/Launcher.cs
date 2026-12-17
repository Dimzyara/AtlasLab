using System;
using System.IO;
using System.Runtime.InteropServices;

internal static class Launcher
{
    private const uint SearchDllDirectory = 0x00000100;
    private const uint SearchDefaultDirectories = 0x00001000;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
    private static extern IntPtr LoadLibraryExW(string file, IntPtr reserved, uint flags);

    [DllImport("kernel32.dll", CharSet = CharSet.Ansi, ExactSpelling = true)]
    private static extern IntPtr GetProcAddress(IntPtr library, string symbol);

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    private delegate int PythonMain(int argc, IntPtr argv);

    private static int Main(string[] arguments)
    {
        if (arguments.Length != 0)
            return 2;

        // Resolve runtime files relative to the launcher, including when started by IIS.
        string directory = AppDomain.CurrentDomain.BaseDirectory;
        IntPtr library = LoadLibraryExW(Path.Combine(directory, "python312.dll"), IntPtr.Zero,
            SearchDllDirectory | SearchDefaultDirectories);
        if (library == IntPtr.Zero)
            return 3;
        IntPtr entryPoint = GetProcAddress(library, "Py_Main");
        if (entryPoint == IntPtr.Zero)
            return 3;

        var python = (PythonMain)Marshal.GetDelegateForFunctionPointer(entryPoint, typeof(PythonMain));
        string[] command = {
            Path.Combine(directory, "atlas-a2.exe"), "-I", "-B", Path.Combine(directory, "analyze.py")
        };
        var argumentPointers = new IntPtr[command.Length + 1];
        IntPtr vector = Marshal.AllocHGlobal(argumentPointers.Length * IntPtr.Size);
        try
        {
            for (int index = 0; index < command.Length; index++)
                argumentPointers[index] = Marshal.StringToHGlobalUni(command[index]);
            Marshal.Copy(argumentPointers, 0, vector, argumentPointers.Length);
            return python(command.Length, vector);
        }
        finally
        {
            Marshal.FreeHGlobal(vector);
            foreach (IntPtr pointer in argumentPointers)
                Marshal.FreeHGlobal(pointer);
        }
    }
}

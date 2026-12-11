import * as NodePath from "node:path"
import { Effect, FileSystem, PlatformError, Stream } from "effect"

const outsideOf = (roots: ReadonlyArray<string>, paths: ReadonlyArray<string>): string | undefined =>
  paths.find((path) => {
    const full = NodePath.resolve(path)

    return !roots.some((root) => full === root || full.startsWith(`${root}${NodePath.sep}`))
  })

const escapes = (pattern: string): boolean => NodePath.isAbsolute(pattern) || pattern.split(/[\\/]/).includes("..")

const denied = (method: string, path: string) =>
  Effect.fail(
    PlatformError.systemError({
      _tag: "PermissionDenied",
      module: "FileSystem",
      method,
      description: "outside the app's own folders",
      pathOrDescriptor: path
    })
  )

export const limitedTo =
  (home: string, others: ReadonlyArray<string>) =>
  (fs: FileSystem.FileSystem): FileSystem.FileSystem => {
    const roots = [home, ...others].map((root) => NodePath.resolve(root))

    const check = (method: string, ...paths: ReadonlyArray<string>) => {
      const outside = outsideOf(roots, paths)

      return outside === undefined ? Effect.void : denied(method, outside)
    }

    const inHome = (options: Parameters<FileSystem.FileSystem["makeTempFile"]>[0]) => ({
      ...options,
      directory: options?.directory ?? home
    })

    const globbing = (pattern: string, root: string) =>
      escapes(pattern) ? denied("glob", pattern) : check("glob", root)

    const guarded = FileSystem.make({
      access: (path, options) => Effect.andThen(check("access", path), fs.access(path, options)),
      copy: (from, to, options) => Effect.andThen(check("copy", from, to), fs.copy(from, to, options)),
      copyFile: (from, to) => Effect.andThen(check("copyFile", from, to), fs.copyFile(from, to)),
      chmod: (path, mode) => Effect.andThen(check("chmod", path), fs.chmod(path, mode)),
      chown: (path, uid, gid) => Effect.andThen(check("chown", path), fs.chown(path, uid, gid)),
      link: (from, to) => Effect.andThen(check("link", from, to), fs.link(from, to)),
      lstat: (path) => Effect.andThen(check("lstat", path), fs.lstat(path)),
      makeDirectory: (path, options) => Effect.andThen(check("makeDirectory", path), fs.makeDirectory(path, options)),
      makeTempDirectory: (options) => {
        const placed = inHome(options)

        return Effect.andThen(check("makeTempDirectory", placed.directory), fs.makeTempDirectory(placed))
      },
      makeTempDirectoryScoped: (options) => {
        const placed = inHome(options)

        return Effect.andThen(check("makeTempDirectoryScoped", placed.directory), fs.makeTempDirectoryScoped(placed))
      },
      makeTempFile: (options) => {
        const placed = inHome(options)

        return Effect.andThen(check("makeTempFile", placed.directory), fs.makeTempFile(placed))
      },
      makeTempFileScoped: (options) => {
        const placed = inHome(options)

        return Effect.andThen(check("makeTempFileScoped", placed.directory), fs.makeTempFileScoped(placed))
      },
      open: (path, options) => Effect.andThen(check("open", path), fs.open(path, options)),
      readDirectory: (path, options) => Effect.andThen(check("readDirectory", path), fs.readDirectory(path, options)),
      readDirectoryEntries: (path) =>
        Effect.andThen(check("readDirectoryEntries", path), fs.readDirectoryEntries(path)),
      readFile: (path) => Effect.andThen(check("readFile", path), fs.readFile(path)),
      readLink: (path) => Effect.andThen(check("readLink", path), fs.readLink(path)),
      realPath: (path) => Effect.andThen(check("realPath", path), fs.realPath(path)),
      remove: (path, options) => Effect.andThen(check("remove", path), fs.remove(path, options)),
      rename: (from, to) => Effect.andThen(check("rename", from, to), fs.rename(from, to)),
      stat: (path) => Effect.andThen(check("stat", path), fs.stat(path)),
      symlink: (from, to) => Effect.andThen(check("symlink", from, to), fs.symlink(from, to)),
      truncate: (path, length) => Effect.andThen(check("truncate", path), fs.truncate(path, length)),
      utimes: (path, atime, mtime) => Effect.andThen(check("utimes", path), fs.utimes(path, atime, mtime)),
      watch: (path, options) => Stream.unwrap(Effect.as(check("watch", path), fs.watch(path, options))),
      writeFile: (path, data, options) => Effect.andThen(check("writeFile", path), fs.writeFile(path, data, options))
    })

    const glob: FileSystem.FileSystem["glob"] = (pattern, options) => {
      const root = options?.root ?? home

      return Effect.andThen(globbing(pattern, root), fs.glob(pattern, { ...options, root }))
    }

    return { ...guarded, glob }
  }

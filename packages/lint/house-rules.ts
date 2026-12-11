import { existsSync, readdirSync, readFileSync } from "node:fs"
import * as Path from "node:path"
import {
  defineRule,
  definePlugin,
  field,
  memberParts,
  nameOf,
  nodesAt,
  posix,
  stringAt,
  textAt,
  typeOf,
  type Node,
  type Reporter
} from "@sth/lint/kit"
import { duplicates } from "./duplicates.ts"
import { isPureDomainModule, isServerOnlyDomainFile, isSharedService } from "./layout.ts"

const docsRoot = "packages/lint/docs"

const packageSource = /\/packages\/(?:shared\/([^/]+)|([^/]+)\/(domain|server|ui)|([^/]+))\/src\/(.+)$/

const packageName = (found: RegExpExecArray): string =>
  found[1] ?? (found[2] === undefined ? (found[4] ?? "") : `${found[2]}-${found[3] ?? ""}`)

const srcPath = (file: string): string | undefined => {
  const normalized = posix(Path.resolve(file))
  const inPackage = packageSource.exec(normalized)

  if (inPackage !== null) return `${packageName(inPackage)}/${inPackage[5]}`
  const index = normalized.lastIndexOf("/src/")

  return index === -1 ? undefined : normalized.slice(index + "/src/".length)
}

const workspacePackage = /^@sth-life\/([^/]+)(?:\/(.+))?$/

const packageTarget = (specifier: string): string | undefined => {
  const found = workspacePackage.exec(specifier)

  if (found === null) return undefined

  return `${found[1]}/${found[2] ?? "index.ts"}`
}

const rootOf = (file: string): string => {
  const normalized = posix(file)

  return normalized.slice(0, normalized.lastIndexOf("/src/") + "/src".length)
}

const duplicateWindow = 40

const sourcesUnder = (root: string) =>
  existsSync(root)
    ? readdirSync(root, { recursive: true, encoding: "utf8" })
        .filter((path) => path.endsWith(".ts"))
        .map((path) => ({ path: posix(path), text: readFileSync(Path.join(root, path), "utf8") }))
    : []

const duplicatesByRoot = new Map(
  ["src", "fixtures/src"].map((root) => {
    const absolute = posix(Path.resolve(root))

    return [absolute, Map.groupBy(duplicates(sourcesUnder(absolute), duplicateWindow), (found) => found.path)] as const
  })
)

const domainPath = /^(?:domains|[^/]+-domain)\/([^/]+)\//

const domainOf = (path: string | undefined): string | undefined =>
  path === undefined ? undefined : domainPath.exec(path)?.[1]

const packageClient = /^[^/]+\/(client\/.*)$/

const clientPathOf = (path: string | undefined): string | undefined => {
  if (path === undefined) return undefined

  if (path.startsWith("client/")) return path

  return packageClient.exec(path)?.[1]
}

const isClientFile = (path: string | undefined): boolean => clientPathOf(path) !== undefined

const ownsMarkup = (path: string | undefined): boolean => {
  const client = clientPathOf(path)

  if (client === undefined) return true

  if (client.startsWith("client/components/")) return true

  if (client.startsWith("client/theme/")) return true

  return client.startsWith("client/stories/")
}

const markupAllowed = new Set(["submodel"])

const styleMethods = new Set(["create", "keyframes", "defineVars", "createTheme"])

const isTestFile = (file: string): boolean => file.endsWith(".test.ts") || posix(file).includes("/test/")

const serverOnlyTargets: ReadonlyArray<RegExp> = [
  /\/handlers\.ts$/,
  /Repo\.ts$/,
  /^framework\/(Handler|Database|Outbox|OutboxRepo|Authentication|Transport|Observability|HttpTracing|SyncRoutes|TelemetryRoutes|migrations)\.ts$/,
  /^framework\/identity\/(Identity|Passwords|Secrets|migrations)\.ts$/,
  /^app\/(Handlers|Routes|Tools|Definition|server|migrations)\.ts$/,
  /^platform\//
]

const serverOnlyPackages: ReadonlyArray<RegExp> = [
  /^bun(:|$)/,
  /^@effect\/platform-bun/,
  /^@effect\/sql/,
  /^effect\/sql/
]

const resolveTarget = (file: string, specifier: string): string | undefined =>
  specifier.startsWith(".") ? srcPath(Path.resolve(Path.dirname(file), specifier)) : packageTarget(specifier)

const isSqlImport = (specifier: string): boolean => specifier === "effect/sql" || specifier.startsWith("@effect/sql")

const mayImportSql = (file: string, path: string | undefined): boolean => {
  if (file.endsWith("Repo.ts")) return true

  if (posix(file).endsWith("/migrations.ts")) return true

  if (isTestFile(file)) return true

  return path?.startsWith("framework/") === true
}

const isServerOnly = (target: string | undefined): boolean => {
  if (target === undefined) return false

  if (isSharedService(target)) return false

  if (isServerOnlyDomainFile(target)) return true

  return serverOnlyTargets.some((pattern) => pattern.test(target))
}

const serviceBuilders = new Set(["Context", "Layer"])

const importsService = (specifier: string, names: ReadonlyArray<string>): boolean =>
  specifier === "effect" && names.some((name) => serviceBuilders.has(name))

const boundaryViolation = (file: string, specifier: string, names: ReadonlyArray<string>): string | undefined => {
  const from = srcPath(file)
  const target = resolveTarget(file, specifier)
  const fromDomain = domainOf(from)
  const targetDomain = domainOf(target)

  if (fromDomain !== undefined && targetDomain !== undefined && fromDomain !== targetDomain)
    return `domains/${fromDomain} imports domains/${targetDomain}; cross-domain steps belong in a handler.`

  if (isSqlImport(specifier) && !mayImportSql(file, from))
    return "effect/sql imported outside *Repo.ts, migrations.ts and framework/."

  if (isClientFile(from) && isServerOnly(target)) return `client code imports server code (${target}).`

  if (isPureDomainModule(from ?? "") && importsService(specifier, names))
    return "a concept module imports Context or Layer; services and layers belong in the domain's service."

  if (isClientFile(from) && serverOnlyPackages.some((pattern) => pattern.test(specifier)))
    return `client code imports ${specifier}.`

  if (isClientFile(from) && specifier === "foldkit/fieldValidation")
    return "a form imports foldkit/fieldValidation; forms use @sth-life/framework/Form.ts, which takes each field's rules and messages from its domain schema."

  if (posix(file).endsWith("/handlers.ts") && /^effect\/(rpc|ai|http)/.test(specifier))
    return "a handlers.ts imports a transport; handlers orchestrate domain services, and transports belong in framework/ and app/."

  return undefined
}

const importedNames = (node: Node): ReadonlyArray<string> =>
  nodesAt(node, "specifiers").flatMap((specifier) => {
    const name = nameOf(field(specifier, "imported"))

    return name === undefined ? [] : [name]
  })

const checkSource = (report: Reporter, filename: string) => (node: Node) => {
  const specifier = stringAt(field(node, "source"), "value")

  if (specifier === undefined) return

  const violation = boundaryViolation(filename, specifier, importedNames(node))

  if (violation === undefined) return

  report(node, `Found ${violation}`)
}

const dayFormatters = new Set(["formatIsoDate", "formatIsoDateUtc"])

const sqlDateFunctions = /\b(substr|substring|date|datetime|strftime|julianday)\s*\(/i

const ownsDays = (file: string): boolean => srcPath(file) === "kernel/Day.ts"

const shippedBefore = "2026102000"

const migrationKey = (node: Node | null | undefined): string | undefined => {
  if (node === null || node === undefined) return undefined
  const key = typeOf(node) === "Property" ? stringAt(field(node, "key"), "value") : undefined

  return key ?? migrationKey(node.parent)
}

const isShippedMigration = (node: Node): boolean => {
  const key = migrationKey(node)

  return key !== undefined && /^\d{10}_/.test(key) && key < shippedBefore
}

const templateText = (node: Node): string =>
  nodesAt(field(node, "quasi"), "quasis")
    .map((quasi) => textAt(field(quasi, "value"), "raw"))
    .join(" ")

const daysFromClock = defineRule({
  docsRoot,
  name: "days-from-clock",
  docs: {
    summary: "A Day comes only from dayOf in kernel/Day.ts, never from a UTC date or SQL date functions.",
    why: "a day depends on the user's time zone and cutoff, so a UTC date or a SQL date() puts late-evening entries on the wrong day.",
    fix: "compute the day in TypeScript with `dayOf(timestamp, zone, cutoff)` from kernel/Day.ts and store or compare that.",
    origin: "sth-life architecture: days are computed once, from the clock and the user's settings."
  },
  create: ({ report, filename }) => ({
    MemberExpression: (node) => {
      const property = memberParts(node).property

      if (!dayFormatters.has(property)) return

      if (ownsDays(filename)) return

      report(node, `Found \`${property}\` outside kernel/Day.ts.`)
    },
    TaggedTemplateExpression: (node) => {
      if (nameOf(field(node, "tag")) !== "sql") return

      if (!sqlDateFunctions.test(templateText(node))) return

      if (isShippedMigration(node)) return

      report(node, "Found a SQL date function that turns a timestamp into a day.")
    }
  })
})

const markupInComponents = defineRule({
  docsRoot,
  name: "markup-in-components",
  docs: {
    summary: "HTML and styles live in client/components and client/theme; pages and apps compose components.",
    why: "when pages build their own markup and styles, the same element is drawn several ways and a design change has to hunt through every page.",
    fix: "add or extend a component in client/components (styles in client/theme) and have the page compose it.",
    origin: "greenfield-personal.md, Front end: a components/ folder is the only place markup and styles live."
  },
  create: ({ report, filename }) => ({
    CallExpression: (node) => {
      if (ownsMarkup(srcPath(filename))) return
      const callee = memberParts(field(node, "callee"))

      if (callee.object === "h" && !markupAllowed.has(callee.property))
        return report(node, `Found \`h.${callee.property}\` outside client/components.`)

      if (callee.object !== "stylex" || !styleMethods.has(callee.property)) return

      report(node, `Found \`stylex.${callee.property}\` outside client/components and client/theme.`)
    }
  })
})

const sharedLogic = defineRule({
  docsRoot,
  name: "shared-logic",
  docs: {
    summary: "Logic the client and server share lives once, in a pure domain module.",
    why: "logic copied between client and server drifts, so the two sides end up disagreeing about the same rule.",
    fix: "move the repeated lines into a pure domain module and import it from both sides.",
    origin: "greenfield-personal.md, Architecture: one way to handle each concern."
  },
  create: ({ report, filename }) => ({
    Program: (node) => {
      const path = srcPath(filename) ?? ""
      const found = duplicatesByRoot.get(rootOf(filename))?.get(path) ?? []

      found.forEach((copy) =>
        report(node, `Found lines ${copy.line}-${copy.endLine} repeated in ${copy.other}:${copy.otherLine}.`, {
          start: { line: copy.line, column: 0 },
          end: { line: copy.endLine, column: 0 }
        })
      )
    }
  })
})

const boundaries = defineRule({
  docsRoot,
  name: "boundaries",
  docs: {
    summary: "Imports respect sth-life's boundaries: domains, client and server, SQL, forms and handlers.",
    why: "each boundary keeps one kind of code from depending on another, so a change stays inside the module that owns it and the client bundle never pulls in server code.",
    fix: "move the import to the layer that owns it: cross-domain steps into a handler, SQL into a *Repo.ts, server code behind the contract, services into the domain's service file.",
    origin: "sth-life AGENTS.md, architecture."
  },
  create: ({ report, filename }) => {
    const check = checkSource(report, filename)

    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check
    }
  }
})

export default definePlugin("house", [daysFromClock, markupInComponents, sharedLogic, boundaries])

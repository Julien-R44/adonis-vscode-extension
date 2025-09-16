import fg from 'fast-glob'
import { join } from 'node:path'

import { Logger } from '#vscode/logger'
import { slash } from '../utilities/index'
import { inertiaRegex } from '../utilities/regexes'
import type { InertiaLink } from '../types/linkers'
import type { AdonisProject } from '../types/projects'

export class InertiaLinker {
  static #matchIndexToPosition(options: { fileContent: string; match: RegExpMatchArray }) {
    const lines = options.fileContent.split('\n')

    // we have to lookup the line with the render( prefix because there could be multiple appearances of the same file name
    // e.g. if you declare a route with the path /about and have your page called about.vue etc., it would highlight the wrong line
    const line = lines.findIndex(
      (line) => line.includes('render(') && line.includes(options.match[1]!)
    )
    const colStart = lines[line]!.indexOf(options.match[1]!)
    const colEnd = colStart + options.match[1]!.length

    return { line, colStart, colEnd }
  }

  static async getLinks(options: {
    fileContent: string
    project: AdonisProject
    pagesDirectories: string[]
  }): Promise<InertiaLink[]> {
    Logger.debug(
      `[InertiaLinker] pagesDirectories=${JSON.stringify(options.pagesDirectories)} project=${options.project.path}`
    )
    const matches = options.fileContent.matchAll(inertiaRegex) || []

    const matchesArray = Array.from(matches)

    const promises = matchesArray.map(async (match) => {
      const pageName = match[1]!.replace(/"|'/g, '').replace(/\./g, '/')

      const pathPatterns = options.pagesDirectories.map((dir) =>
        slash(join(options.project.path, dir, `${pageName}.{vue,jsx,tsx,svelte}`))
      )

      Logger.debug(
        `[InertiaLinker] looking for page via path pageName="${pageName}" pathPatterns=${JSON.stringify(
          pathPatterns
        )}`
      )

      const filesViaPath = await fg(pathPatterns, {
        onlyFiles: true,
        caseSensitiveMatch: false,
        cwd: slash(options.project.path),
      })

      Logger.debug(
        `[InertiaLinker] matched files via path for pageName="${pageName}": ${JSON.stringify(filesViaPath)}`
      )

      const position = InertiaLinker.#matchIndexToPosition({
        fileContent: options.fileContent,
        match,
      })

      if (filesViaPath.length) {
        return {
          templatePath: slash(filesViaPath[0]!),
          position,
        }
      }

      const fileName = pageName.split('/').pop()!

      const wildcardPatterns = options.pagesDirectories.map((dir) =>
        slash(join(options.project.path, dir, `**/${fileName}.{vue,jsx,tsx,svelte}`))
      )

      Logger.debug(
        `[InertiaLinker] looking for page via wildcard fileName="${fileName}" wildcardPatterns=${JSON.stringify(
          wildcardPatterns
        )}`
      )

      const filesViaWildcard = await fg(wildcardPatterns, {
        onlyFiles: true,
        caseSensitiveMatch: false,
        cwd: slash(options.project.path),
      })

      Logger.debug(
        `[InertiaLinker] matched files via wildcard for fileName="${fileName}": ${JSON.stringify(
          filesViaWildcard
        )}`
      )

      if (filesViaWildcard.length) {
        return {
          templatePath: slash(filesViaWildcard[0]!),
          position,
        }
      }

      return { templatePath: null, position }
    })

    const result = await Promise.all(promises)
    return result.filter(Boolean) as InertiaLink[]
  }
}

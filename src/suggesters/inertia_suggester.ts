import fg from 'fast-glob'
import { join, normalize, relative } from 'node:path'

import type { Suggestion } from '../types'
import { slash } from '../utilities/index'
import type { AdonisProject } from '../types/projects'

export class InertiaSuggester {
  static async getInertiaSuggestions(options: {
    text: string
    project: AdonisProject
    pagesDirectories: string[]
  }): Promise<Suggestion[]> {
    const text = options.text.replaceAll(/"|'|/g, '').replaceAll('.', '/').replaceAll(/\s/g, '')
    const pagesDirectoriesAbs = options.pagesDirectories.map((dir) =>
      join(options.project.path, dir)
    )
    const globPatterns = pagesDirectoriesAbs.map((dir) => slash(`${dir}/**/*.{vue,jsx,tsx,svelte}`))
    const matchedFiles = await fg(globPatterns, {
      onlyFiles: true,
      caseSensitiveMatch: false,
    })

    // Check if the filename includes the text across any pages directory
    const foundFiles = matchedFiles.filter((file) =>
      new RegExp(`(.*)${text}(.*)\\.(vue|jsx|tsx|svelte)$`, 'i').test(file)
    )

    return foundFiles.map((file) => {
      const baseDir =
        pagesDirectoriesAbs.find((dir) => file.startsWith(dir)) || pagesDirectoriesAbs[0]!
      return {
        text: slash(relative(baseDir, file).replace(/\.(vue|jsx|tsx|svelte)$/, '')),
        detail: slash(relative(options.project.path, file)),
        documentation: '',
        filePath: normalize(file),
      }
    })
  }
}

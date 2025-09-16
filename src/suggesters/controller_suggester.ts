import fg from 'fast-glob'
import { join, normalize, relative } from 'node:path'

import type { Suggestion } from '../types'
import { slash } from '../utilities/index'
import type { AdonisProject } from '../types/projects'
import { getMethodsInSourceFile } from '../utilities/misc'

export class ControllerSuggester {
  /**
   * Sanitize text input by removing quotes and whitespaces.
   *
   * Also remove the #controllers/ prefix if the project is Adonis 6. So
   * we keep only the controller name + methods
   */
  static #sanitizeInput(project: AdonisProject, text: string) {
    text = text.replaceAll(/"|'/g, '').replaceAll('.', '/').replaceAll(/\s/g, '')

    if (project.isAdonis6()) {
      const match = text.match(/^#controllers\/(.*)$/)
      text = match ? match[1]! : ''
    }

    return text
  }

  /**
   * Returns absolute paths to the app controllers directories
   */
  static #getAppControllersDirectories(project: AdonisProject) {
    const dirs = project.isAdonis6()
      ? ['app/controllers', 'app/Controllers/Http']
      : ['app/Controllers/Http', 'app/controllers']
    return dirs.map((dir) => join(project.path, dir))
  }

  /**
   * Get all controllers file paths in the project.
   */
  static async #getAllControllers(controllersDirectories: string[]) {
    const globPatterns = controllersDirectories.map((dir) => slash(`${dir}/**/*.ts`))
    return fg(globPatterns, {
      onlyFiles: true,
      caseSensitiveMatch: false,
    })
  }

  /**
   * Given a list of controllers files and the text input, filter the files
   * to keep only the ones matching
   */
  static #filterControllersFiles(options: { controllersFiles: string[]; text: string }) {
    const { controllersFiles, text } = options
    const regex = new RegExp(`(.*)${text}(.*)\\.ts$`, 'i')
    return controllersFiles.filter((file) => regex.test(file))
  }

  static async geControllerSuggestions(options: {
    text: string
    project: AdonisProject
  }): Promise<Suggestion[]> {
    const text = this.#sanitizeInput(options.project, options.text)
    const controllersDirectories = this.#getAppControllersDirectories(options.project)
    const controllersFiles = await this.#getAllControllers(controllersDirectories)

    const foundFiles = this.#filterControllersFiles({
      controllersFiles,
      text,
    })

    return foundFiles.map((file) => {
      const baseDir =
        controllersDirectories.find((dir) => file.startsWith(dir)) || controllersDirectories[0]!
      const controllerName = slash(relative(baseDir, file).replace('.ts', ''))
      const withSubpathPrefix = `#controllers/${controllerName}`

      const fileMethods = getMethodsInSourceFile(normalize(file))
      const bulletListMethods = fileMethods.map((method) => `* ${method}`)?.join('\n')

      return {
        text: options.project.isAdonis6() ? withSubpathPrefix : controllerName,
        detail: slash(relative(options.project.path, file)),
        documentation: `**Methods**\n${bulletListMethods}`,
        filePath: normalize(file),
      }
    })
  }
}

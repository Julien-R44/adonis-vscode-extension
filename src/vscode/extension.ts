import type { ExtensionContext } from 'vscode'

import type { RoutesTreeDataProvider } from './tree_views/routes/tree_data_provider'
import type { CommandsTreeDataProvider } from './tree_views/commands/tree_data_provider'

/**
 * Store common objects used throughout the extension.
 */
export class Extension {
  static routesTreeDataProvider: RoutesTreeDataProvider
  static commandsTreeDataProvider: CommandsTreeDataProvider
}

let extensionContext: ExtensionContext

/**
 * Save a referece for this extension's context
 */
export function setExtensionContext(context: ExtensionContext) {
  extensionContext = context
}

/**
 * Return a reference for this extension's context
 */
export function getExtensionContext(): ExtensionContext {
  return extensionContext
}

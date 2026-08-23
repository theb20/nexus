import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { checkForUpdates } from './updater/autoUpdater'

// Accelerators registered here work app-wide even though autoHideMenuBar
// hides the visible bar - each item just forwards a semantic action name
// to the renderer, which already has the context (active tab, etc.) to
// decide what to do with it.
export function setupApplicationMenu(win: BrowserWindow): void {
  const trigger = (action: string): void => win.webContents.send('shortcut:trigger', action)

  const template: MenuItemConstructorOptions[] = [
    {
      label: 'Nexus',
      submenu: [
        { label: 'Nouvel onglet', accelerator: 'CmdOrCtrl+T', click: () => trigger('newTab') },
        { label: "Fermer l'onglet", accelerator: 'CmdOrCtrl+W', click: () => trigger('closeTab') },
        {
          label: "Rouvrir l'onglet fermé",
          accelerator: 'CmdOrCtrl+Shift+T',
          click: () => trigger('reopenTab')
        },
        { label: "Barre d'adresse", accelerator: 'CmdOrCtrl+L', click: () => trigger('focusAddressBar') },
        { label: 'Ajouter aux favoris', accelerator: 'CmdOrCtrl+D', click: () => trigger('bookmarkPage') },
        { label: 'Historique', accelerator: 'CmdOrCtrl+H', click: () => trigger('openHistory') },
        { label: 'Téléchargements', accelerator: 'CmdOrCtrl+J', click: () => trigger('openDownloads') },
        {
          label: 'Rechercher dans la page',
          accelerator: 'CmdOrCtrl+F',
          click: () => trigger('findInPage')
        },
        { label: 'Actualiser', accelerator: 'CmdOrCtrl+R', click: () => trigger('reload') },
        {
          label: 'Palette de commandes',
          accelerator: 'CmdOrCtrl+K',
          click: () => trigger('openCommandPalette')
        },
        { label: 'Vérifier les mises à jour', click: () => checkForUpdates() },
        { type: 'separator' },
        { role: 'quit', label: 'Quitter' }
      ]
    },
    {
      label: 'Édition',
      submenu: [
        { role: 'undo', label: 'Annuler' },
        { role: 'redo', label: 'Rétablir' },
        { type: 'separator' },
        { role: 'cut', label: 'Couper' },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' },
        { role: 'selectAll', label: 'Tout sélectionner' }
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

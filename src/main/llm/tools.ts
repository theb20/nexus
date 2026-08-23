import type { ViewManager } from '../browser-view/ViewManager'
import type { FieldSuggestion } from '@shared/types/pageModel'
import { actionLog, type ActionStatus } from './actionLog'

// Provider-agnostic tool catalog: plain JSON-schema-shaped descriptions.
// Each provider (anthropic/openai/gemini) translates this into its own
// native tool-calling format - see providers/*.ts.
export interface ToolParamSpec {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object'
  description?: string
  items?: ToolParamSpec
  properties?: Record<string, ToolParamSpec>
  required?: string[]
}

export interface ToolSpec {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, ToolParamSpec>
    required?: string[]
  }
}

export const TOOL_CATALOG: ToolSpec[] = [
  {
    name: 'navigate',
    description:
      "Navigue l'onglet actif vers une URL, ou lance une recherche si le texte fourni n'est pas une URL valide.",
    parameters: {
      type: 'object',
      properties: { url: { type: 'string', description: 'URL ou termes de recherche' } },
      required: ['url']
    }
  },
  {
    name: 'go_back',
    description: "Revient en arrière dans l'historique de navigation de l'onglet actif.",
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'go_forward',
    description: "Avance dans l'historique de navigation de l'onglet actif.",
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'reload',
    description: "Recharge la page de l'onglet actif.",
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'wait_for_load',
    description:
      "Attend que la page de l'onglet actif ait fini de charger (y compris un court délai de stabilisation pour les applications type SPA) avant de la lire ou d'interagir avec elle. À utiliser après navigate ou après un clic qui déclenche un changement de page.",
    parameters: {
      type: 'object',
      properties: { timeoutMs: { type: 'number', description: 'Délai maximum en millisecondes (défaut 5000).' } }
    }
  },
  {
    name: 'new_tab',
    description: 'Ouvre un nouvel onglet, optionnellement directement sur une URL.',
    parameters: { type: 'object', properties: { url: { type: 'string' } } }
  },
  {
    name: 'switch_tab',
    description: 'Bascule vers un onglet existant (voir list_tabs pour les ids).',
    parameters: {
      type: 'object',
      properties: { tabId: { type: 'string' } },
      required: ['tabId']
    }
  },
  {
    name: 'close_tab',
    description: 'Ferme un onglet existant par son id.',
    parameters: {
      type: 'object',
      properties: { tabId: { type: 'string' } },
      required: ['tabId']
    }
  },
  {
    name: 'list_tabs',
    description: 'Liste les onglets actuellement ouverts (id, titre, url).',
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'read_page',
    description:
      "Lit la page actuellement affichée dans l'onglet actif : champs de formulaire détectés (avec leur id, et leur état coché pour les cases à cocher/boutons radio), éléments cliquables détectés (boutons/liens, avec leur id et leur texte), et un extrait du texte visible de la page.",
    parameters: { type: 'object', properties: {} }
  },
  {
    name: 'get_element_status',
    description:
      "Vérifie l'état d'un élément détecté par read_page avant d'interagir avec lui : existe-t-il encore, est-il visible, activé, dans la zone visible de l'écran. Utile si la page a pu changer depuis le dernier read_page.",
    parameters: {
      type: 'object',
      properties: { elementId: { type: 'string' } },
      required: ['elementId']
    }
  },
  {
    name: 'fill_fields',
    description:
      "Remplit des champs de formulaire détectés par read_page, en utilisant leurs id. Pour un champ texte, fournis value. Pour une case à cocher ou un bouton radio, fournis checked (true/false) plutôt que value. Chaque champ est relu juste après remplissage pour confirmer que la valeur a réellement été appliquée - le résultat indique précisément lesquels ont réussi.",
    parameters: {
      type: 'object',
      properties: {
        suggestions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              fieldId: { type: 'string' },
              value: { type: 'string', description: 'Pour les champs texte/liste.' },
              checked: { type: 'boolean', description: 'Pour les cases à cocher/boutons radio.' }
            },
            required: ['fieldId']
          }
        }
      },
      required: ['suggestions']
    }
  },
  {
    name: 'paste_text',
    description:
      "Copie le texte fourni dans le presse-papiers et simule un vrai raccourci coller (Ctrl+V / Cmd+V) au niveau du navigateur, dans la page active. À utiliser pour les interfaces qui ne sont PAS de vrais champs de formulaire détectables par read_page - typiquement les cellules d'un tableur en ligne (Google Sheets, Excel Online) qui sont dessinées comme une grille personnalisée sans <input> par cellule. Assure-toi d'abord que le bon endroit (la bonne cellule) est sélectionné - par exemple en cliquant dessus via click_element si elle apparaît dans les éléments cliquables, ou en tapant sa référence dans la zone de nom du tableur si celle-ci est détectée comme champ par read_page, puis appelle cet outil.",
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description:
            'Texte à coller. Pour remplir plusieurs cellules à la suite sur une ligne, sépare les valeurs par une tabulation (\\t) ; pour plusieurs lignes, sépare par un retour à la ligne (\\n) - un tableur interprète ce format comme une grille lors du collage.'
        }
      },
      required: ['text']
    }
  },
  {
    name: 'click_element',
    description:
      "Clique sur un élément détecté par read_page (bouton, lien...) via son id. Si l'élément est classifié comme sensible (bouton d'envoi/soumission de candidature), une confirmation explicite sera demandée à l'utilisateur avant que le clic ne prenne réellement effet - le résultat de cet outil te dira si l'élément était sensible, mais ne garantit pas que l'action a été finalisée par l'utilisateur.",
    parameters: {
      type: 'object',
      properties: { elementId: { type: 'string' } },
      required: ['elementId']
    }
  },
  {
    name: 'double_click',
    description: 'Double-clique sur un élément détecté par read_page.',
    parameters: { type: 'object', properties: { elementId: { type: 'string' } }, required: ['elementId'] }
  },
  {
    name: 'hover',
    description: "Survole un élément (utile pour révéler un menu déroulant qui n'apparaît qu'au survol).",
    parameters: { type: 'object', properties: { elementId: { type: 'string' } }, required: ['elementId'] }
  },
  {
    name: 'scroll_to',
    description: "Fait défiler la page pour amener un élément dans la zone visible avant d'interagir avec lui.",
    parameters: { type: 'object', properties: { elementId: { type: 'string' } }, required: ['elementId'] }
  },
  {
    name: 'get_action_log',
    description:
      "Retourne l'historique des actions récemment exécutées (outil appelé, statut, résumé, horodatage). À utiliser quand l'utilisateur demande ce qui a été fait.",
    parameters: {
      type: 'object',
      properties: { limit: { type: 'number', description: "Nombre d'entrées à retourner (défaut 20)." } }
    }
  }
]

// Tools where a transient DOM-timing failure (element not yet mounted,
// SPA still re-rendering) is common enough to warrant one automatic retry
// before surfacing the failure to the model.
const RETRYABLE_TOOLS = new Set(['read_page', 'fill_fields', 'click_element'])
const RETRY_DELAY_MS = 400

export interface ToolExecutionResult {
  status: ActionStatus
  resultText: string
  actionLabel: string
}

export function createToolExecutor(
  viewManager: ViewManager
): (name: string, input: Record<string, unknown>) => Promise<ToolExecutionResult> {
  const runOnce = async (name: string, input: Record<string, unknown>): Promise<ToolExecutionResult> => {
    switch (name) {
      case 'navigate': {
        const url = String(input.url ?? '')
        const tabId = viewManager.getActiveTabId()
        if (!tabId) throw new Error('Aucun onglet actif.')
        viewManager.navigate(tabId, url)
        return {
          status: 'success',
          resultText: `Navigation lancée vers "${url}".`,
          actionLabel: `Navigation vers ${url}`
        }
      }
      case 'go_back': {
        const tabId = viewManager.getActiveTabId()
        if (!tabId) throw new Error('Aucun onglet actif.')
        viewManager.goBack(tabId)
        return { status: 'success', resultText: 'Retour en arrière effectué.', actionLabel: 'Retour en arrière' }
      }
      case 'go_forward': {
        const tabId = viewManager.getActiveTabId()
        if (!tabId) throw new Error('Aucun onglet actif.')
        viewManager.goForward(tabId)
        return { status: 'success', resultText: 'Avancé dans l’historique.', actionLabel: "Avance dans l'historique" }
      }
      case 'reload': {
        const tabId = viewManager.getActiveTabId()
        if (!tabId) throw new Error('Aucun onglet actif.')
        viewManager.reload(tabId)
        return { status: 'success', resultText: 'Page rechargée.', actionLabel: 'Rechargement de la page' }
      }
      case 'wait_for_load': {
        const timeoutMs = typeof input.timeoutMs === 'number' ? input.timeoutMs : undefined
        await viewManager.waitForLoad(timeoutMs)
        return { status: 'success', resultText: 'Page chargée.', actionLabel: 'Attente du chargement' }
      }
      case 'new_tab': {
        const url = typeof input.url === 'string' ? input.url : undefined
        const id = viewManager.createTab(url)
        return { status: 'success', resultText: `Nouvel onglet créé (id=${id}).`, actionLabel: 'Nouvel onglet' }
      }
      case 'switch_tab': {
        const tabId = String(input.tabId ?? '')
        viewManager.switchTo(tabId)
        return {
          status: 'success',
          resultText: `Onglet ${tabId} activé.`,
          actionLabel: `Bascule vers l'onglet ${tabId}`
        }
      }
      case 'close_tab': {
        const tabId = String(input.tabId ?? '')
        viewManager.closeTab(tabId)
        return {
          status: 'success',
          resultText: `Onglet ${tabId} fermé.`,
          actionLabel: `Fermeture de l'onglet ${tabId}`
        }
      }
      case 'list_tabs': {
        const snapshot = viewManager.getSnapshot()
        return { status: 'success', resultText: JSON.stringify(snapshot), actionLabel: 'Liste des onglets' }
      }
      case 'read_page': {
        const page = await viewManager.extractActiveTab()
        return { status: 'success', resultText: JSON.stringify(page), actionLabel: 'Lecture de la page' }
      }
      case 'get_element_status': {
        const elementId = String(input.elementId ?? '')
        const status = await viewManager.getElementStatus(elementId)
        return {
          status: status.exists ? 'success' : 'error',
          resultText: JSON.stringify(status),
          actionLabel: `Vérification de l'élément ${elementId}`
        }
      }
      case 'fill_fields': {
        const suggestions = (input.suggestions as FieldSuggestion[] | undefined) ?? []
        const results = await viewManager.fillActiveTab(suggestions)
        const okCount = results.filter((r) => r.ok).length
        const failed = results.filter((r) => !r.ok).map((r) => r.fieldId)
        const status: ActionStatus =
          failed.length === 0 ? 'success' : okCount === 0 ? 'error' : 'partial'
        const resultText =
          failed.length === 0
            ? `${okCount}/${results.length} champ(s) rempli(s) et vérifié(s) avec succès.`
            : `${okCount}/${results.length} champ(s) rempli(s) et vérifié(s). Échec pour les champs id : ${failed.join(', ')} (valeur non appliquée - vérifie leur état avec get_element_status).`
        return { status, resultText, actionLabel: `${okCount}/${results.length} champ(s) rempli(s)` }
      }
      case 'paste_text': {
        const text = String(input.text ?? '')
        viewManager.pasteIntoActiveTab(text)
        return {
          status: 'success',
          resultText:
            'Collage effectué à l’emplacement actuellement sélectionné dans la page. Vérifie le résultat avec read_page si besoin.',
          actionLabel: 'Collage de texte'
        }
      }
      case 'click_element': {
        const elementId = String(input.elementId ?? '')
        const { ok, sensitive } = await viewManager.clickInActiveTab(elementId)
        if (!ok) {
          return {
            status: 'error',
            resultText: 'Élément introuvable (id invalide ou page changée depuis le dernier read_page).',
            actionLabel: `Clic sur l'élément ${elementId} (échec)`
          }
        }
        return {
          status: 'success',
          resultText: sensitive
            ? "Clic effectué. Cet élément a été classifié comme sensible (bouton d'envoi) : une confirmation utilisateur est maintenant en attente - informe l'utilisateur qu'il doit la valider dans la fenêtre qui s'affiche."
            : 'Clic effectué.',
          actionLabel: `Clic sur l'élément ${elementId}`
        }
      }
      case 'double_click':
      case 'hover':
      case 'scroll_to': {
        const elementId = String(input.elementId ?? '')
        const action = name === 'double_click' ? 'dblclick' : name === 'scroll_to' ? 'scroll' : 'hover'
        const ok = await viewManager.interactWithElement(elementId, action)
        const labels = { double_click: 'Double-clic', hover: 'Survol', scroll_to: 'Défilement' } as const
        return {
          status: ok ? 'success' : 'error',
          resultText: ok ? 'Action effectuée.' : 'Élément introuvable.',
          actionLabel: `${labels[name as keyof typeof labels]} sur l'élément ${elementId}`
        }
      }
      case 'get_action_log': {
        const limit = typeof input.limit === 'number' ? input.limit : 20
        return {
          status: 'success',
          resultText: JSON.stringify(actionLog.recent(limit)),
          actionLabel: "Consultation du journal d'actions"
        }
      }
      default:
        throw new Error(`Outil inconnu : ${name}`)
    }
  }

  return async (name, input) => {
    let result: ToolExecutionResult
    try {
      result = await runOnce(name, input)
    } catch (err) {
      if (RETRYABLE_TOOLS.has(name)) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS))
        try {
          result = await runOnce(name, input)
        } catch (retryErr) {
          result = {
            status: 'error',
            resultText: `Échec : ${retryErr instanceof Error ? retryErr.message : String(retryErr)}`,
            actionLabel: `Échec de l'outil ${name}`
          }
        }
      } else {
        result = {
          status: 'error',
          resultText: `Échec : ${err instanceof Error ? err.message : String(err)}`,
          actionLabel: `Échec de l'outil ${name}`
        }
      }
    }

    actionLog.record(name, input, result.status, result.actionLabel)
    return result
  }
}

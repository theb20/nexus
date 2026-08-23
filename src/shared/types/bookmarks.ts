export interface BookmarkFolder {
  id: string
  name: string
}

export interface BookmarkEntry {
  id: string
  url: string
  title: string
  folderId: string | null
  createdAt: string
}

export interface BookmarksSnapshot {
  folders: BookmarkFolder[]
  entries: BookmarkEntry[]
}

export const DEFAULT_SHEET_ID = '16v8qviISF_HGjUF9WTm6axonTBQsb4w6um0qh8wC7C8'
export const DEFAULT_SHEET_GID = '1725674877'

export const config = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  sheetId: import.meta.env.VITE_GOOGLE_SHEET_ID || DEFAULT_SHEET_ID,
  sheetGid: import.meta.env.VITE_GOOGLE_SHEET_GID || DEFAULT_SHEET_GID,
  sheetName: import.meta.env.VITE_GOOGLE_SHEET_NAME || 'Sheet1',
}

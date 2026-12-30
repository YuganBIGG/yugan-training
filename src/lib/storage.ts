import { openDB } from 'idb'
import type { AppData } from '../types'

const dbPromise = openDB('yugan-training', 1, {
  upgrade(db) {
    db.createObjectStore('app')
  },
})

export const loadLocalData = async () => (await dbPromise).get('app', 'main-data') as Promise<AppData | undefined>
export const saveLocalData = async (data: AppData) => (await dbPromise).put('app', data, 'main-data')

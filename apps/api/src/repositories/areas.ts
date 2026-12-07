import type { Area } from '@dta/shared'
import { all, get, type Db } from '../db/connection'

export const listAreas = (db: Db) => all<Area>(db, 'select id, name, lat, lng from areas order by id')
export const areaById = (db: Db, id: number) => get<Area>(db, 'select id, name, lat, lng from areas where id = ?', id)

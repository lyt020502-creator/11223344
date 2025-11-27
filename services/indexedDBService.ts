import { PromptTemplate } from '../types';

// 数据库配置
const DB_NAME = 'stylePromptsDB';
const DB_VERSION = 1;
const STORE_NAME = 'templates';

// 数据库实例
let db: IDBDatabase | null = null;

/**
 * 打开或创建IndexedDB数据库
 * @returns Promise<IDBDatabase> 数据库实例
 */
export const openDatabase = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    // 检查浏览器是否支持IndexedDB
    if (!('indexedDB' in window)) {
      reject(new Error('浏览器不支持IndexedDB'));
      return;
    }

    // 如果数据库已经打开，直接返回
    if (db) {
      resolve(db);
      return;
    }

    // 打开数据库连接
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    // 数据库升级或首次创建时触发
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      // 检查是否已存在对象存储空间
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        // 创建对象存储空间，使用id作为主键
        const store = db.createObjectStore(STORE_NAME, {
          keyPath: 'id',
          autoIncrement: false
        });

        // 创建索引，方便查询
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('tags', 'tags', { unique: false, multiEntry: true });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };

    // 数据库打开成功
    request.onsuccess = (event) => {
      db = (event.target as IDBOpenDBRequest).result;
      resolve(db);
    };

    // 数据库打开失败
    request.onerror = (event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };

    // 数据库阻塞
    request.onblocked = () => {
      reject(new Error('数据库被其他连接阻塞，请关闭其他标签页后重试'));
    };
  });
};

/**
 * 关闭数据库连接
 */
export const closeDatabase = (): void => {
  if (db) {
    db.close();
    db = null;
  }
};

/**
 * 获取所有模板
 * @returns Promise<PromptTemplate[]> 模板数组
 */
export const getAllTemplates = (): Promise<PromptTemplate[]> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 根据ID获取模板
 * @param id 模板ID
 * @returns Promise<PromptTemplate | undefined> 模板对象或undefined
 */
export const getTemplateById = (id: string): Promise<PromptTemplate | undefined> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 根据标签获取模板
 * @param tag 标签名称
 * @returns Promise<PromptTemplate[]> 模板数组
 */
export const getTemplatesByTag = (tag: string): Promise<PromptTemplate[]> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('tags');
      const request = index.getAll(tag);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 保存模板（创建或更新）
 * @param template 模板对象
 * @returns Promise<PromptTemplate> 保存后的模板对象
 */
export const saveTemplate = (template: PromptTemplate): Promise<PromptTemplate> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      
      // 设置更新时间
      const updatedTemplate = {
        ...template,
        updatedAt: Date.now()
      };
      
      const request = store.put(updatedTemplate);

      request.onsuccess = () => {
        resolve(updatedTemplate);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };

      transaction.oncomplete = () => {
        // 事务完成，不需要额外操作
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 批量保存模板
 * @param templates 模板对象数组
 * @returns Promise<PromptTemplate[]> 保存后的模板对象数组
 */
export const saveTemplates = (templates: PromptTemplate[]): Promise<PromptTemplate[]> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      
      const updatedTemplates = templates.map(template => ({
        ...template,
        updatedAt: Date.now()
      }));
      
      // 批量保存
      const requests = updatedTemplates.map(template => store.put(template));
      
      // 检查所有请求是否成功
      const results = await Promise.all(
        requests.map(request => {
          return new Promise<PromptTemplate>((res, rej) => {
            request.onsuccess = () => {
              const template = updatedTemplates.find(t => t.id === request.result);
              if (template) {
                res(template);
              } else {
                rej(new Error('模板保存失败'));
              }
            };
            request.onerror = (event) => {
              rej((event.target as IDBRequest).error);
            };
          });
        })
      );

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };

      transaction.oncomplete = () => {
        resolve(results);
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 删除模板
 * @param id 模板ID
 * @returns Promise<boolean> 删除是否成功
 */
export const deleteTemplate = (id: string): Promise<boolean> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };

      transaction.oncomplete = () => {
        // 事务完成，不需要额外操作
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 清空所有模板
 * @returns Promise<boolean> 清空是否成功
 */
export const clearAllTemplates = (): Promise<boolean> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };

      transaction.oncomplete = () => {
        // 事务完成，不需要额外操作
      };
    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 获取模板数量
 * @returns Promise<number> 模板数量
 */
export const getTemplateCount = (): Promise<number> => {
  return new Promise(async (resolve, reject) => {
    try {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.count();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = (event) => {
        reject((event.target as IDBRequest).error);
      };

      transaction.onerror = (event) => {
        reject((event.target as IDBTransaction).error);
      };
    } catch (error) {
      reject(error);
    }
  });
};

// 导出所有函数
export const indexedDBService = {
  openDatabase,
  closeDatabase,
  getAllTemplates,
  getTemplateById,
  getTemplatesByTag,
  saveTemplate,
  saveTemplates,
  deleteTemplate,
  clearAllTemplates,
  getTemplateCount
};

export default indexedDBService;
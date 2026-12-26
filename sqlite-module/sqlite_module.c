/*
  SQLite Storage Module for GTAC-Server
  Module follows auth_module registration pattern
  Compiles to: modules/sqlite_module.dll
  Purpose: Replace JSON storage with SQLite for accounts, profiles, audit logging
  
  Build: gcc -shared -o modules/sqlite_module.dll sqlite_module.c -llua51 -lsqlite3 -lole32
*/

#include <windows.h>
#include <stdio.h>
#include <string.h>
#include <sqlite3.h>

// ==================================--------------------------
// Module State (global for the DLL's Lua state)
// ==================================--------------------------

static sqlite3 *g_db = NULL;
static char g_dbPath[MAX_PATH] = {0};
static char g_tablePrefix[64] = "jobs_rp_";
static int g_schemaVersion = 0;

/*
  Segment 4/8: SQL Execution and Query Functions
  db_exec for statements, db_query for result-sets
*/

// db_exec: Execute SQL statement (no results returned)
static int sqlite_db_exec(lua_State *L) {
    sqlite3 **dbPtr = (sqlite3 **)luaL_checkudata(L, 1, "sqlite3_connection");
    const char *sql = luaL_optstring(L, 2, "");
    
    if (!*dbPtr || !sql) {
        lua_pushboolean(L, 0);
        lua_pushstring(L, "Invalid database or SQL");
        return 2;
    }
    
    char *errMsg = 0;
    int rc = sqlite3_exec(*dbPtr, sql, NULL, NULL, &errMsg);
    
    if (rc != SQLITE_OK) {
        lua_pushboolean(L, 0);
        lua_pushstring(L, errMsg);
        sqlite3_free(errMsg);
        return 2;
    }
    
    lua_pushboolean(L, 1);
    return 1;
}

// db_query: Query with results return {ok=true, rows={...}}
static int sqlite_db_query(lua_State *L) {
    sqlite3 **dbPtr = (sqlite3 **)luaL_checkudata(L, 1, "sqlite3_connection");
    const char *sql = luaL_optstring(L, 2, "");
    
    if (!*dbPtr || !sql) {
        lua_pushboolean(L, 0);
        lua_pushstring(L, "Invalid database or SQL");
        return 2;
    }
    
    sqlite3_stmt *stmt;
    int rc = sqlite3_prepare_v2(*dbPtr, sql, -1, &stmt, NULL);
    
    if (rc != SQLITE_OK) {
        lua_pushboolean(L, 0);
        lua_pushstring(L, sqlite3_errmsg(*dbPtr));
        return 2;
    }
    
    int colCount = sqlite3_column_count(stmt);
    
    // Create result table: {rows = {{col1=val, col2=val}, ...}}
    lua_newtable(L);  // rows table
    int rowIdx = 0;
    
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        lua_newtable(L);  // one row
        rowIdx++;
        
        for (int i = 0; i < colCount; i++) {
            const char *colName = sqlite3_column_name(stmt, i);
            int type = sqlite3_column_type(stmt, i);
            
            lua_pushinteger(L, i + 1);  // 1-based index key
            
            switch (type) {
                case SQLITE_INTEGER:
                    lua_pushinteger(L, sqlite3_column_int64(stmt, i));
                    break;
                case SQLITE_FLOAT:
                    lua_pushnumber(L, sqlite3_column_double(stmt, i));
                    break;
                case SQLITE_TEXT:
                    lua_pushstring(L, (const char *)sqlite3_column_text(stmt, i));
                    break;
                default:
                    lua_pushnil(L);
                    break;
            }
            
            // Set as key-value in row table
            lua_settable(L, -3);
        }
        
        // Set row in rows table via numeric index
        lua_rawseti(L, -2, rowIdx);
    }
    
    sqlite3_finalize(stmt);
    
    // Return { ok=true, rows={...} }
    // Push boolean first, then the rows table
    lua_pushboolean(L, 1);
    lua_pushvalue(L, -3);  // copy of rows table
    lua_remove(L, -4);  // remove the original rows table
    
    return 2;  // boolean + table
}
/*
  Segment 3/8: Database Open/Close Functions
  Implements db_open and db_close matching auth_module function pattern
*/

// db_open: Open or create SQLite database
// Usage: sqlite.db_open(path?) - if no path, uses "gtac.sqlite" default
static int sqlite_db_open(lua_State *L) {
    const char *path = luaL_optstring(L, 1, NULL);
    
    if (!path) {
        // Use default: gtac.sqlite in the resource folder
        path = "gtac.sqlite";
    }
    
    // Construct full path (relative to resource folder)
    char fullPath[MAX_PATH];
    snprintf(fullPath, MAX_PATH, "%s", path);
    
    // Ensure directory exists - extract directory portion
    char dirBuf[MAX_PATH];
    strncpy(dirBuf, fullPath, MAX_PATH);
    char *lastSlash = strrchr(dirBuf, '\\');
    if (lastSlash) *lastSlash = '\0';
    
    // Create directory if needed
    CreateDirectory(dirBuf, NULL);
    
    // Open SQLite (READWRITE + CREATE)
    int rc = sqlite3_open_v2(fullPath, &g_db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, NULL);
    
    if (rc != SQLITE_OK) {
        lua_pushnil(L);
        lua_pushstring(L, sqlite3_errmsg(g_db));
        sqlite3_close(g_db);
        g_db = NULL;
        return 2;
    }
    
    // Store connection as userdata with metatable for gc
    sqlite3 **dbPtr = (sqlite3 **)lua_newuserdata(L, sizeof(sqlite3 *));
    *dbPtr = g_db;
    
    // Set metatable
    luaL_getmetatable(L, "sqlite3_connection");
    lua_setmetatable(L, -2);
    
    lua_pushboolean(L, 1);
    return 1;
}

// db_close: Close database connection
static int sqlite_db_close(lua_State *L) {
    sqlite3 **dbPtr = (sqlite3 **)luaL_checkudata(L, 1, "sqlite3_connection");
    if (dbPtr && *dbPtr) {
        sqlite3_close(*dbPtr);
        *dbPtr = NULL;
    }
    lua_pushboolean(L, 1);
    return 1;
}
// Module registration table will be populated by sqlite_register()
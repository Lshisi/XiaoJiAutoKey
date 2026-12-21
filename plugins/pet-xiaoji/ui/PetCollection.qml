import QtQuick
import "PetCharacters.js" as Characters
import "PetDesign.js" as Design

QtObject {
    id: root
    required property QtObject pluginApi
    property var library: ({})
    readonly property var items: root.library.items || []
    readonly property var selected: root.items.find(item => item.name === root.pluginApi.settings.customPet
        && item.base === root.pluginApi.settings.character) || null
    // 每次管理操作先读最新引用，遇到损坏的角色库时禁止按空库处理。
    function readCharacters() {
        const data = root.pluginApi.readData("characters")
        if (!data.ok) throw Error(data.error)
        const list = data.exists ? JSON.parse(JSON.stringify(data.data)).items : []
        if (!Array.isArray(list)) throw Error(qsTr("角色库格式无效"))
        return {items: list.map(item => Design.validate(item, Characters.characters)), revision: data.revision}
    }

    // 列表和后台只保留轻量配置，切换角色时由绘制窗口按需读取图集。
    function reload() {
        if (!root.pluginApi.active) { root.library = {}; return }
        try {
            const data = root.readCharacters()
            root.library = {ok: true, revision: data.revision, items: data.items}
        } catch (error) {
            root.library = {ok: false, error: String(error)}
        }
    }

    // 缺图只影响当前角色的显示，保留原配置供后续修复。
    function renderedSelection() {
        if (!root.selected) return null
        try { return root.resolveAssets(root.selected) }
        catch (error) { console.warn(String(error)); return null }
    }

    // 运行时把独立素材文件展开成绘制组件使用的像素字符串，保存时仍只写回引用。
    function resolveAssets(item) {
        const result = Object.assign({}, item, {layers: item.layers.map(layer => Object.assign({}, layer))})
        const files = Object.create(null)
        for (const layer of result.layers) {
            if (!/^asset:/.test(layer.asset)) continue
            const id = layer.asset.slice(6)
            if (!files[id]) {
                const file = root.readPixelFile(id).data
                files[id] = {width: file.width, height: file.height, raw: file.width + ":" + file.height + ":" + file.pixels}
            }
            const asset = files[id]
            if (layer.sheet && (asset.width % layer.sheet.columns !== 0 || asset.height % layer.sheet.rows !== 0))
                throw Error(qsTr("素材宽高必须能按图集行列等分") + " " + id)
            layer.asset = asset.raw
        }
        return result
    }

    // 将宿主返回的 Qt 容器转成普通数组，列表与上传共用同一份磁盘快照和版本。
    function readAssetIndex() {
        const data = root.pluginApi.readData("assets")
        if (!data.ok) throw Error(data.error)
        const index = data.exists ? JSON.parse(JSON.stringify(data.data)) : {next: 1, items: []}
        if (!Array.isArray(index?.items) || !Number.isSafeInteger(index.next) || index.next < 1)
            throw Error(qsTr("素材索引格式无效，已停止写入"))
        return {index: index, revision: data.revision}
    }

    // 同一角色多层共用一张图时只列一次，按完整引用匹配，避免编号前缀误判。
    function assetUsers(items, id) {
        return items.filter(item => item.layers.some(layer => layer.asset === "asset:" + id)).map(item => item.name)
    }

    // 仅列出本插件的像素素材，额外识别上传中断后没有写入索引的文件。
    function listAssets() {
        const index = root.readAssetIndex().index
        const characters = root.readCharacters().items
        if (typeof root.pluginApi.listData !== "function") {
            const known = index.items.map(entry => Object.assign({}, entry, {asset: "asset:" + entry.id,
                indexed: true, usedBy: root.assetUsers(characters, entry.id)}))
            return {next: index.next, items: known, indexedOnly: true}
        }
        const files = root.pluginApi.listData()
        if (!files.ok) throw Error(files.error)
        const items = []
        for (const key of JSON.parse(JSON.stringify(files.names))) {
            if (!/^asset_[a-z0-9][a-z0-9_-]{0,41}$/.test(key)) continue
            const id = key.slice(6)
            const entry = index.items.find(item => item.id === id)
            const asset = entry || root.readPixelFile(id).data
            items.push({id: id, asset: "asset:" + id, width: asset.width, height: asset.height,
                        indexed: !!entry, usedBy: root.assetUsers(characters, id)})
        }
        return {next: index.next, items: items}
    }

    // 删除和发现未登记素材时都核对实际像素格式，不接受路径或其他插件数据名。
    function readPixelFile(id) {
        if (typeof id !== "string" || !/^[a-z0-9][a-z0-9_-]{0,41}$/.test(id)) throw Error(qsTr("素材编号无效"))
        const file = root.pluginApi.readData("asset_" + id)
        if (!file.ok) throw Error(file.error)
        if (!file.exists) throw Error(qsTr("找不到素材") + " " + id)
        const data = file.data
        Design.parsePixelAsset(data.width + ":" + data.height + ":" + data.pixels)
        return file
    }

    // 仅删除明确指定且无角色引用的单个文件，索引写入失败时保留原文件。
    function deleteAsset(id) {
        if (typeof root.pluginApi.removeData !== "function") throw Error(qsTr("请更新宿主后再删除素材"))
        const file = root.readPixelFile(id)
        const snapshot = root.readAssetIndex()
        const users = root.assetUsers(root.readCharacters().items, id)
        if (users.length) throw Error(qsTr("素材仍被这些角色使用") + " " + users.join("、"))
        const next = snapshot.index.items.filter(entry => entry.id !== id)
        let saved = null
        if (next.length !== snapshot.index.items.length) {
            saved = root.pluginApi.writeData("assets", {next: snapshot.index.next, items: next}, snapshot.revision)
            if (!saved.ok) throw Error(saved.error)
        }
        const removed = root.pluginApi.removeData("asset_" + id, file.revision)
        if (!removed.ok) {
            if (saved && !root.pluginApi.writeData("assets", snapshot.index, saved.revision).ok)
                throw Error(qsTr("删除失败且索引已变更，请重新查询素材列表"))
            throw Error(removed.error)
        }
        return {deleted: id}
    }

    // 导出自包含离线角色包，随包打包全部引用的像素素材。
    function exportBundle(item) {
        const clean = Design.validate(item, Characters.characters)
        const assets = {}
        for (const layer of clean.layers) {
            if (!/^asset:/.test(layer.asset)) continue
            const id = layer.asset.slice(6)
            if (assets[id]) continue
            const file = root.readPixelFile(id).data
            assets[id] = {width: file.width, height: file.height, pixels: file.pixels}
        }
        return {format: "xiaoji-pet-bundle", version: 1, character: clean, assets: assets}
    }

    // 仅在内存中展开角色包像素供领养前真实预览，不写入本机磁盘。
    function resolveBundle(bundle) {
        const clean = Design.validate(bundle?.character, Characters.characters)
        const sourceAssets = bundle?.assets || {}
        const result = Object.assign({}, clean, {layers: clean.layers.map(layer => Object.assign({}, layer))})
        const parsedCache = Object.create(null)
        for (const layer of result.layers) {
            if (!/^asset:/.test(layer.asset)) continue
            const id = layer.asset.slice(6)
            if (!parsedCache[id]) {
                const entry = sourceAssets[id]
                if (!entry || typeof entry !== "object") {
                    throw Error(qsTr("角色包缺少像素素材 %1，请使用新版生成的在线短码或离线包").arg(id))
                }
                const raw = entry.width + ":" + entry.height + ":" + entry.pixels
                const parsed = Design.parsePixelAsset(raw)
                parsedCache[id] = {
                    width: parsed.width,
                    height: parsed.height,
                    raw: parsed.width + ":" + parsed.height + ":" + parsed.pixels
                }
            }
            const asset = parsedCache[id]
            if (layer.sheet && (asset.width % layer.sheet.columns !== 0 || asset.height % layer.sheet.rows !== 0))
                throw Error(qsTr("素材宽高必须能按图集行列等分") + " " + id)
            layer.asset = asset.raw
        }
        return result
    }

    // 按像素内容复用已有素材，尽量节约宿主每插件 32 份数据文件配额。
    function findMatchingAssetId(parsed) {
        const index = root.readAssetIndex().index
        for (const entry of index.items) {
            if (entry.width !== parsed.width || entry.height !== parsed.height) continue
            try {
                const existing = root.readPixelFile(entry.id).data
                if (existing.pixels === parsed.pixels) return entry.id
            } catch (e) {}
        }
        return ""
    }

    // 领养自包含角色包：先校验并查重名，再按内容去重写入素材并重映射引用。
    function importBundle(bundle, update, activateNow) {
        root.resolveBundle(bundle)
        const clean = Design.validate(bundle.character, Characters.characters)
        if (!root.library.ok) throw Error(root.library.error || qsTr("角色库暂不可用"))
        const exists = root.items.some(entry => entry.name === clean.name)
        if (update && !exists) throw Error(qsTr("找不到要更新的角色"))
        if (!update && exists) throw Error(qsTr("已有同名角色，请先改名或删除旧角色"))

        const sourceAssets = bundle.assets || {}
        const remap = Object.create(null)
        for (const layer of clean.layers) {
            if (!/^asset:/.test(layer.asset)) continue
            const id = layer.asset.slice(6)
            if (remap[id]) continue
            const entry = sourceAssets[id]
            const raw = entry.width + ":" + entry.height + ":" + entry.pixels
            const parsed = Design.parsePixelAsset(raw)
            const reused = root.findMatchingAssetId(parsed)
            if (reused) {
                remap[id] = reused
            } else {
                const stored = root.storeAsset(raw, id)
                remap[id] = stored.id
            }
        }
        const remapped = Object.assign({}, clean, {
            layers: clean.layers.map(layer => {
                if (!/^asset:/.test(layer.asset)) return Object.assign({}, layer)
                const id = layer.asset.slice(6)
                return Object.assign({}, layer, {asset: "asset:" + remap[id]})
            })
        })
        return root.store(remapped, update, activateNow)
    }

    // 索引之外可能还有独立文件，分配新编号时也要避开，避免覆盖已有素材。
    function storeAsset(raw, requestedId) {
        const asset = Design.parsePixelAsset(raw)
        const snapshot = root.readAssetIndex()
        const index = snapshot.index
        let id = typeof requestedId === "string" ? requestedId.toLowerCase().replace(/[^a-z0-9_-]/g, "-") : ""
        if (!/^[a-z0-9][a-z0-9_-]{0,41}$/.test(id)) id = ""
        for (;;) {
            if (!id) {
                if (index.next >= Number.MAX_SAFE_INTEGER) throw Error(qsTr("素材编号超出范围"))
                id = "asset-" + index.next++
            }
            if (!index.items.some(item => item.id === id)) {
                const file = root.pluginApi.readData("asset_" + id)
                if (!file.ok) throw Error(file.error)
                if (!file.exists) break
            }
            id = ""
        }
        const saved = root.pluginApi.writeData("asset_" + id, asset, "")
        if (!saved.ok) throw Error(qsTr("写入素材失败") + " " + id + " · " + saved.error)
        index.items.push({id: id, width: asset.width, height: asset.height})
        const indexed = root.pluginApi.writeData("assets", index, snapshot.revision)
        if (!indexed.ok) throw Error(qsTr("更新素材索引失败") + " " + id + " · " + indexed.error)
        return {id: id, asset: "asset:" + id, width: asset.width, height: asset.height}
    }
    Component.onCompleted: root.reload()
    property Connections changes: Connections {
        target: root.pluginApi
        function onActiveChanged() { root.reload() }
        function onDataChanged(name) { if (name === "characters") root.reload() }
    }
    // 内置角色始终保留自己的门派 ID，外观与动作使用独立选择。
    function activate(item) {
        if (!root.pluginApi.saveSettings({character: item.base, customPet: item.name}))
            throw Error(qsTr("角色切换失败"))
    }
    // 按原名改动单个角色，只有操作当前角色时才同步选择。写设置失败时按修订号回滚。
    function changeCharacter(name, newName, remove) {
        const snapshot = root.readCharacters()
        const next = snapshot.items.slice()
        const pos = next.findIndex(item => item.name === name)
        if (pos < 0) throw Error(qsTr("未找到自定义角色"))
        const old = next[pos]
        const active = root.pluginApi.settings.customPet === name && root.pluginApi.settings.character === old.base
        let target = {base: old.base, name: ""}
        if (remove) next.splice(pos, 1)
        else {
            target = Design.validate(Object.assign({}, old, {name: newName}), Characters.characters)
            if (next.some((item, i) => i !== pos && item.name === target.name)) throw Error(qsTr("已有同名角色"))
            next[pos] = target
        }
        const result = root.pluginApi.writeData("characters", {items: next}, snapshot.revision)
        if (!result.ok) throw Error(result.error)
        if (active) {
            try { root.activate(target) }
            catch (error) {
                const restored = root.pluginApi.writeData("characters", {items: snapshot.items}, result.revision)
                if (!restored.ok) throw Error(qsTr("角色库已变更，切换失败，请重新查询角色列表"))
                throw error
            }
        }
        return remove ? {deleted: name, reset: active} : {renamed: name, name: target.name, active: active}
    }

    // 新领养不覆盖同名角色，只有显式更新可以替换已有条目。保存前确认引用仍能读取。
    function store(input, update, activateNow) {
        const item = Design.validate(input, Characters.characters)
        if (!root.library.ok) throw Error(root.library.error || qsTr("角色库暂不可用"))
        const next = root.items.slice()
        const index = next.findIndex(entry => entry.name === item.name)
        if (update && index < 0) throw Error(qsTr("找不到要更新的角色"))
        if (!update && index >= 0) throw Error(qsTr("已有同名角色，请先在工坊改名"))
        root.resolveAssets(item)
        if (index < 0) next.push(item)
        else next[index] = item
        const switchNow = activateNow || (update && root.selected?.name === item.name)
        const result = root.pluginApi.writeData("characters", {items: next}, root.library.revision)
        if (!result.ok) {
            root.reload()
            throw Error(result.error)
        }
        if (switchNow) root.activate(item)
        return item.name
    }
}

import QtQuick
import "baixiaosheng" as BaixiaoshengPlugin

BaixiaoshengPlugin.Main {
    previewMode: true
    previewPayload: pluginApi.settings.demoData ? ({
        war: "大战！英雄南山马场",
        battle: "浮香丘",
        orecar: "跨服·渝州",
        school: "丐帮·美酒飘香",
        rescue: "少林·乱世",
        card: ["英雄无盐岛", "英雄天工坊", "英雄灵霄峡"],
        lucky: ["雀食", "鸿鸿", "圆圆"],
        draw: ["纯阳含香·萝莉", "万花娇娘·萝莉", "天策女杰·萝莉", "少林豆佛·正太", "七秀婷婷·萝莉"],
        mapEvents: {
            "楚天社": [["援护山阳", "楚州·山阳村"], ["保卫难民", "楚州·末口镇"]],
            "云从社": [["保全药田", "银霜口·青牛谷"]], "披风会": [["险途护航", "河西瀚漠·琼甲寨东南"]],
            "穹野卫": [["谷中杂务", "伊丽川·杏花谷"]]
        },
        library: {
            exam: [{question: "藏剑山庄现任庄主叶英之父名叫____。", answer: "叶孟秋"}],
            maintenance: [{title: "版本更新公告", date: "2026/11/30", url: "https://jx3.xoyo.com/announce/gg.html?id=1335956"}],
            news: [{title: "全新战术风格套装「苍衿执律」", date: "2026/12/01", url: "https://jx3.xoyo.com/show-2458-7612-1.html"}],
            weibo: {items: [{title: "双 12 新品实装预览", date_published: "2026-12-02T02:01:08Z", url: "https://weibo.com/1761587065/Ru363fDQx"}]},
            rework: [{title: "苍生铸世资料片武学调整", time: "2026-11-12", url: "https://jx3.xoyo.com/announce/gg.html?id=1335924"}],
            extracts: [{date: "2026/11/19", url: "https://jx3.xoyo.com/announce/gg.html?id=1335936", desc: {content: "<p>◎ 武学</p><p>1、七秀</p><p>·修复【名动四方·悟】的待机特效显示问题。</p>"}}],
            servers: [{server: "梦江南", zone: "电信区", status: "拥挤"}, {server: "眉间雪", zone: "无界区", status: "正常"}],
            adventure: {page: 1, pages: 1, list: [{dwID: 3, szName: "阴阳两界", bPerfect: true, nClassify: 2}, {dwID: 48, szName: "烹调法", nClassify: 1}]},
            food: [{name: "云州刀削面·精", kungfu: "冰心诀", school: "七秀", color: "紫", "class": "增强食品", boost: "内功"}, {name: "羊肉烩面", kungfu: "冰心诀", school: "七秀", color: "蓝", "class": "增强食品", boost: "内功"}],
            flowers: {"九寨沟·镜海": [{name: "一级玫瑰", color: "红，黄，蓝，橙，粉", line: ["31"]}]}
        },
        weekly: {
            conn: ["洞天福地·守卫泥兰", "龙泉府·雪国冬猎"],
            raid: ["洛阳之战", "冰火岛·荒血路", "阆风悬城"]
        }
    }) : null
}

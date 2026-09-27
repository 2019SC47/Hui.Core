(function () {
    // 默认走同源相对路径：部署时前端与 Core 反代在同一站点下，不需要改这份文件，
    // 也不会出现"正式产物默认连本机契约桩"。本机开发用 ?apiBase=core|stub|<完整地址> 选一次，
    // 选择记进 localStorage，刷新后不用每次带参数。
    var presets = {
        core: 'http://localhost:5000/api/v1/',
        stub: 'http://localhost:5001/api/v1/'
    };

    function fromQuery(name) {
        var matched = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);

        return matched ? decodeURIComponent(matched[1]) : '';
    }

    var choice = fromQuery('apiBase');

    if (choice) {
        localStorage.setItem('pems.apiBase', choice);
    } else {
        choice = localStorage.getItem('pems.apiBase') || '';
    }

    window.AppConfig = {
        appTitle: 'PEMS',

        auth: {
            // mock: app 内置假数据，只用于登录页脱机演示；api: 走 baseUrl 真实接口
            mode: 'api',
            baseUrl: choice ? (presets[choice] || choice) : '/api/v1/',
            systemCode: 'extjs'
        }
    };
})();

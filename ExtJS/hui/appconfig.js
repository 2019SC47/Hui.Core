(function () {
    // 生产默认走同源相对路径。本机 Sencha watch 默认直连 Core 5000，避免 /api 跟着 1841 开发服务器走。
    // ?apiBase=core|stub|<完整地址> 可覆盖默认值，选择会记进 localStorage。
    var presets = {
        core: 'http://localhost:5000/api/v1/',
        stub: 'http://localhost:5001/api/v1/'
    };

    function fromQuery(name) {
        var matched = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search);

        return matched ? decodeURIComponent(matched[1]) : '';
    }

    var choice = fromQuery('apiBase'),
        isSenchaWatch = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') &&
            location.port === '1841';

    if (choice) {
        localStorage.setItem('pems.apiBase', choice);
    } else {
        choice = localStorage.getItem('pems.apiBase') || '';
    }

    if (!choice && isSenchaWatch) {
        choice = 'core';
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

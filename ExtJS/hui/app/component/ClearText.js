/**
 * 带清除按钮的文本框。
 */
Ext.define('Hui.component.ClearText', {
    extend: 'Ext.form.field.Text',

    alias: 'widget.hui-cleartext',

    triggers: {
        clear: {
            // 使用 Ext Classic 自带 clear trigger，交给当前主题负责图标和对齐。
            cls: 'x-form-clear-trigger',
            tooltip: '清除',
            handler: function (field) {
                field.setValue(null);
            }
        }
    }
});

/**
 * 带清除按钮的文本框。
 */
Ext.define('Hui.component.ClearText', {
    extend: 'Ext.form.field.Text',

    alias: 'widget.hui-cleartext',

    triggers: {
        clear: {
            // trigger 不是 Button：图标类要加在 trigger 元素自身，handler 首参是 field
            cls: 'x-fa fa-times',
            tooltip: '清除',
            handler: function (field) {
                field.setValue(null);
            }
        }
    }
});

/** Publication formatting is retained in source but disabled in distributed builds. */
export const PUBLICATION_FORMATTING: boolean = false;

/** Recognise display-name fields without treating login handles or general titles as nicknames. */
export function isNicknameEditor(editor: HTMLElement): boolean {
    return editor.matches('input[name=nickname],input[name=display_name],input[name=first_name],input[name=last_name],input[name=firstname],input[name=lastname]');
}

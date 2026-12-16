import { splitPhoneNumber } from '../../../helpers/assets/phoneCodes'

/*
  Formato de teléfonos del buzón.

  Vivía dentro de WhatsappMessages, pero el buzón embebido del Admin necesita el
  mismo formato para pasárselo a OpenChat. Es una función pura: se extrae tal
  cual, sin cambiar ningún caso.
*/

export const phoneFormatter = (params) => {
    const val = typeof params === 'object' && params !== null ? params.value : params;
    if (!val) return "";

    const digits = String(val).replace(/\D/g, "");

    // Con lada: México (+52, también con el "1" de WhatsApp) y +1 en 10
    // dígitos; los demás países, la lada y el número tal cual.
    if (digits.length > 10) {
        const { code, number } = splitPhoneNumber(`+${digits}`);
        if (number.length === 10) {
            const lada = code === '+521' ? '+52' : code;
            return `${lada} (${number.slice(0, 3)}) ${number.slice(3, 6)}-${number.slice(6)}`;
        }
        return `${code} ${number}`;
    }

    // Local sin código (10 dígitos)
    if (digits.length === 10) {
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }

    return val;
};

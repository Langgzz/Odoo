export const parseErrorMessage = (rawMessage) => {
    const regex = /__({.*?})__$/;
    const contextMatch = rawMessage.match(regex);
    let jsonContext = {};
    let message = rawMessage.trim();

    if (contextMatch) {
        try {
            jsonContext = JSON.parse(contextMatch[1]);
            message = message.replace(regex, "").trim();
        } catch {
            // ...
        }
    }

    return { message, context: jsonContext };
};

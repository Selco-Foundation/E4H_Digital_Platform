import XLSX from 'xlsx';
const EXCEL_TYPES = ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"];

// Selco: every failure (schema compile, unreadable file, a JSON root that is not a list, a record that fails
// validation) reaches fileValidator; nothing is submitted then
export const onConfirm = (
    file,
    SchemaDefinitions,
    ajv,
    t,
    setShowBulkUploadModal,
    fileValidator,
    onSubmitBulk,
    setProgress
) => {
    const validateAll = (records, validate, withPath) => {
        if (!Array.isArray(records)) {
            fileValidator(t("WBH_ERROR_FILE_NOT_SUPPORTED"));
            setProgress(0);
            return false;
        }
        if (!records.length) {
            fileValidator(t("WBH_BULK_UPLOAD_EMPTY", "The file has no records to upload"));
            setProgress(0);
            return false;
        }
        const index = records.findIndex((record) => !validate(record));
        if (index === -1) return true;
        const error = validate.errors?.[0];
        const path = withPath && error?.instancePath ? "InctancePath : " + error.instancePath + " " : "";
        fileValidator(path + error?.message + " on index " + index);
        setProgress(0);
        return false;
    };
    const readSafely = (parse, withPath, validate) => (event) => {
        let records;
        try {
            records = parse(event);
        } catch (error) {
            fileValidator(error.message);
            setProgress(0);
            return;
        }
        if (validateAll(records, validate, withPath)) {
            onSubmitBulk(records, setProgress);
        }
    };

    // a file that can't be read (e.g. removed or changed after it was picked) ends with an error, not in silence
    const failedRead = (reader) => () => {
        fileValidator(reader.error?.message || t("WBH_ERROR_FILE_NOT_SUPPORTED"));
        setProgress(0);
    };

    try {
        SchemaDefinitions["$schema"] = "http://json-schema.org/draft-07/schema#";
        const validate = ajv.compile(SchemaDefinitions);
        if (file && file.type === "application/json") {
            const reader = new FileReader();
            reader.onload = readSafely((event) => JSON.parse(event.target.result), true, validate);
            reader.onerror = failedRead(reader);
            reader.readAsText(file);
        } else if (file && EXCEL_TYPES.includes(file.type)) {
            // the first row holds the column names; each further row becomes one record
            const reader = new FileReader();
            reader.onload = readSafely(
                (event) => {
                    const workbook = XLSX.read(new Uint8Array(event.target.result), { type: "array" });
                    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                    return XLSX.utils.sheet_to_json(worksheet);
                },
                false,
                validate
            );
            reader.onerror = failedRead(reader);
            reader.readAsArrayBuffer(file);
        } else {
            fileValidator(t("WBH_ERROR_FILE_NOT_SUPPORTED"));
            setProgress(0);
        }
        setShowBulkUploadModal(false);
    } catch (error) {
        fileValidator(error.message);
        setShowBulkUploadModal(false);
    }
};

export const generateJsonTemplate = (schema, isArray = true) => {
    let propertyTemplateObject = {}
    if (schema.properties) {
        propertyTemplateObject = Object.keys(schema.properties).reduce((acc, property) => {
            let isRequired = false;
            if (schema?.required) {
                isRequired = schema.required.includes(property);
            }
            if (schema.properties[property].type == "object") {
                acc[property] = generateJsonTemplate(schema.properties[property], false);
            }
            else if (schema.properties[property].type == "array") {
                if (schema.properties[property].items) {
                    if (Array.isArray(schema.properties[property].items) && schema.properties[property].items.length > 0 && schema.properties[property]?.items[0]) {
                        acc[property] = generateJsonTemplate(schema.properties[property].items[0], true);
                    }
                    else {
                        acc[property] = generateJsonTemplate(schema.properties[property].items, true);
                    }
                }
            }
            else {
                if (schema.properties[property].type) {
                    acc[property] = `${schema.properties[property].type}${isRequired ? " required" : ""}`;
                }
                else {
                    acc[property] = `${schema.type}${isRequired ? " required" : ""}`;
                }

            }
            return acc;
        }, {});
    }
    else {
        propertyTemplateObject = `${schema.type}`
    }
    return isArray ? [propertyTemplateObject] : propertyTemplateObject;
}

export const downloadTemplate = (template, isJson, fileValidator, t) => {
    try {
        if (template && Array.isArray(template) && template.length == 1) {
            if (isJson) {
                const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "template.json";
                a.click();
                URL.revokeObjectURL(url);
            }
            else {
                // if any property of template is not string then fileValidator(t('WBH_ERROR_TEMPLATE')) and return
                for (const property in template[0]) {
                    if (typeof template[0][property] != "string") {
                        fileValidator(t('WBH_SCHEMA_NOT_SUITABLE'));
                        return;
                    }
                }
                const ws = XLSX.utils.json_to_sheet(template);
                ws['!cols'] = Array(XLSX.utils.decode_range(ws['!ref']).e.c + 1).fill({ width: 15 });
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
                XLSX.writeFile(wb, 'template.xlsx');
            }
        }
        else {
            fileValidator(t('WBH_ERROR_TEMPLATE'));
        }
    } catch (e) {
        fileValidator(e.message);
    }
}
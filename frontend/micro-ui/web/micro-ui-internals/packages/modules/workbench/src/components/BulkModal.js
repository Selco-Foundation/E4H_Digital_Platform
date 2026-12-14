import React, { useState, useEffect, useRef } from "react";
import { onConfirm, generateJsonTemplate, downloadTemplate } from "../utils/BulkUploadUtils";
import Ajv from "ajv";
import { useTranslation } from "react-i18next";
import { FileUploadModal, Card, SVG } from "@egovernments/digit-ui-react-components";
import { Toast } from "@egovernments/digit-ui-components";
import { CloseSvg } from "@egovernments/digit-ui-react-components";
import { Loader } from "@egovernments/digit-ui-components";
import _ from "lodash";
import { onEnterOrSpace } from "../utils/a11y";


const ProgressBar = ({ progress, onClose, results }) => {
    const [selectedErrorIndex, setSelectedErrorIndex] = useState(null);

    const errorResults = results.filter((result) => !result.success);
    const successCount = results.length - errorResults.length;

    const handleErrorClick = (index) => {
        setSelectedErrorIndex((prevIndex) => (prevIndex === index ? null : index));
    };


    return (
        <div>
            <div className="overlay"></div>
            <div className="progressBarContainer">
                <div className="progressBar" style={{ width: `${progress}%` }}></div>
                <div className="progressHeading">
                    {progress === 100 ? (
                        <div
                            className="success-container"
                        >
                            Succeeded <div
                                className="success-count"
                            >
                                {successCount}
                            </div>
                        </div>
                    ) : (
                        `Processing: ${progress}%`
                    )}
                </div>
                {progress === 100 && (
                    <div className="closeButton" role="button" tabIndex={0} onClick={onClose} onKeyDown={onEnterOrSpace(onClose)}>
                        <CloseSvg />
                    </div>
                )}
                {errorResults.length === 0 ? (
                    <div className="results-container-orange">
                        <div className="no-errors">No errors found</div>
                    </div>
                ) :
                    (
                        <div className="results-container">
                            <div>
                                {errorResults.map((result, index) => (
                                    <div
                                        key={result.index}
                                        className="results-list-item"
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => handleErrorClick(index)}
                                        onKeyDown={onEnterOrSpace(() => handleErrorClick(index))}
                                    >
                                        {' Error at item ' + (result.index + 1) + ': '}
                                        {result.error}
                                        {selectedErrorIndex === index && (
                                            <div className="results-details">
                                                {JSON.stringify(result.data, null, 2)}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )
                }
            </div>
        </div>
    );
};



export const BulkModal = ({ showBulkUploadModal, setShowBulkUploadModal, moduleName, masterName, uploadFileTypeXlsx = true }) => {
    const [showToast, setShowToast] = useState(null);
    const [showErrorToast, setShowErrorToast] = useState(false);
    const { t } = useTranslation();
    const [progress, setProgress] = useState(0);
    const [results, setResults] = useState([]);
    // Selco: one upload at a time, from reading the file until the last record is sent, so a second batch can't
    // overwrite the results of the first
    const isUploading = useRef(false);
    const [uploading, setUploading] = useState(false);
    const setUploadingState = (value) => {
        isUploading.current = value;
        setUploading(value);
    };
    // (fileValidator is defined further down; the effect runs after render)
    // the upload button stays usable while a batch runs; opening the dialog then only says so
    useEffect(() => {
        if (showBulkUploadModal && isUploading.current) {
            fileValidator(t("WBH_BULK_UPLOAD_IN_PROGRESS", "An upload is still running. Wait for it to finish."));
        }
    }, [showBulkUploadModal]);

    const [template, setTemplate] = useState(["Error in template"]);
    const [uiConfigs, setUiConfigs] = useState({});
    const [noSchema, setNoSchema] = useState(false);


    // Selco: not strict and no format checks, so a schema with e.g. "format": "date" can still be compiled
    const ajv = new Ajv({ strict: false, validateFormats: false });
    ajv.addVocabulary(["x-unique", "x-ref-schema", "x-ui-schema"])
    const tenantId = Digit.ULBService.getCurrentTenantId();
    const { isLoading: isSchemaLoading, data: schemaData } = Digit.Hooks.workbench.getMDMSSchema(`${moduleName}.${masterName}`, tenantId);
    const { isLoading: isPureSchemaLoading, pureSchemaDefinition } = Digit.Hooks.workbench.usePureSchemaDefinition();

    useEffect(() => {
        if (schemaData?.customUiConfigs) {
            setUiConfigs({ customUiConfigs: schemaData?.customUiConfigs });
        }
        if (schemaData?.schema?.noSchemaFound) {
            setNoSchema(true);
        }
    }, [isSchemaLoading]);


    useEffect(() => {
        if (pureSchemaDefinition && typeof template[0] === "string") {
            setTemplate(generateJsonTemplate(pureSchemaDefinition));
        }
        else if (pureSchemaDefinition && typeof template[0] === "object" && uploadFileTypeXlsx) {
            for (const property in template[0]) {
                if (typeof template[0][property] != "string") {
                    fileValidator(t('WBH_SCHEMA_NOT_SUITABLE'));
                    return;
                }
            }
        }
    }, [pureSchemaDefinition, template]);

    const addAPI = uiConfigs?.customUiConfigs?.addAPI;
    const body = addAPI?.requestBody
        ? { ...addAPI?.requestBody }
        : {
            Mdms: {
                tenantId: tenantId,
                schemaCode: `${moduleName}.${masterName}`,
                uniqueIdentifier: null,
                data: {},
                isActive: true,
            },
        };
    const reqCriteriaAdd = {
        url: addAPI ? addAPI?.url : `/${Digit.Hooks.workbench.getMDMSContextPath()}/v2/_create/${moduleName}.${masterName}`,
        params: {},
        body: { ...body },
        config: {
            enabled: pureSchemaDefinition ? true : false,
            select: (data) => {
                return data?.SchemaDefinitions?.[0] || {};
            },
        },
    };
    const mutation = Digit.Hooks.useCustomAPIMutationHook(reqCriteriaAdd);

    const fileValidator = (errMsg) => {
        setShowErrorToast(true);
        setShowToast(errMsg);
        setTimeout(() => {
            setShowErrorToast(false);
            setShowToast(false);
        }, 2000);
        setShowBulkUploadModal(false);
    };

    const onSubmitBulk = async (dataArray, setProgress) => {
        setProgress(0);
        const updatedResults = [...results];
        const onSuccess = (index, response) => {
            updatedResults.push({ index, success: true, error: null, response, data: dataArray[index] });
            const currentProgress = Math.floor(((index + 1) / dataArray.length) * 100);
            setResults([...updatedResults]);
            setProgress(currentProgress);
        };

        const onError = (index, resp) => {
            // Handle error for the specific index
            let err = "Unknown Error";
            if (resp?.response?.data?.Errors && resp?.response?.data?.Errors.length > 0) {
                err = resp?.response?.data?.Errors[0]?.code
            }
            updatedResults.push({ index, success: false, error: err, response: null, data: dataArray[index] });
            const currentProgress = Math.floor(((index + 1) / dataArray.length) * 100);
            setResults([...updatedResults]);
            setProgress(currentProgress);
        };

        const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
        const count=5;
        for (let i = 0; i < dataArray.length; i++) {
            const data = dataArray[i];
            const bodyCopy = _.cloneDeep(body); // Create a deep copy of the body to avoid modifying the original

            _.set(bodyCopy, addAPI?.requestJson ? addAPI?.requestJson : "Mdms.data", { ...data });

            try {
                const response = await mutation.mutateAsync({
                    params: {},
                    body: {
                        ...bodyCopy,
                    },
                });

                // Call success callback
                onSuccess(i, response);
            } catch (error) {
                // Call error callback
                onError(i, error);
            }

            // Introduce a delay of 1 second before the next iteration
            if(i%count===0){
                await delay(600);
            }
        }
    };
    if (noSchema) {
        return (
            <Card>
                <span className="workbench-no-schema-found">
                    <h4>{t("WBH_NO_SCHEMA_FOUND")}</h4>
                    <SVG.NoResultsFoundIcon width="20em" height={"20em"} />
                </span>
            </Card>
        );
    }


    const startUpload = (file) => {
        if (!pureSchemaDefinition) {
            fileValidator(t("WBH_SCHEMA_NOT_SUITABLE"));
            return;
        }
        if (isUploading.current) {
            fileValidator(t("WBH_BULK_UPLOAD_IN_PROGRESS", "An upload is still running. Wait for it to finish."));
            return;
        }
        setUploadingState(true);
        const fail = (message) => {
            setUploadingState(false);
            fileValidator(message);
        };
        const submit = async (records, setProgressOfUpload) => {
            try {
                await onSubmitBulk(records, setProgressOfUpload);
            } finally {
                setUploadingState(false);
            }
        };
        onConfirm(file, pureSchemaDefinition, ajv, t, setShowBulkUploadModal, fail, submit, setProgress);
    };

    const onCloseProgresbar = () => {
        setProgress(0);
        setResults([]);
    }

    if (isPureSchemaLoading || isSchemaLoading) {
        return <Loader page={true} variant={"PageLoader"} />
    }

    return (
        <div>
            {(uploading || progress > 0) && progress <= 100 && (
                <ProgressBar progress={progress} onClose={onCloseProgresbar} results={results} />
            )}
            {showBulkUploadModal && (
                <FileUploadModal
                    heading={"WBH_BULK_UPLOAD_HEADER"}
                    cancelLabel={"WBH_LOC_EDIT_MODAL_CANCEL"}
                    submitLabel={"WBH_BULK_UPLOAD_SUBMIT"}
                    onSubmit={startUpload}
                    onClose={() => setShowBulkUploadModal(false)}
                    t={t}
                    fileTypes={uploadFileTypeXlsx ? ["xlsx", "xls"] : ["json"]}
                    fileValidator={fileValidator}
                    onClickDownloadSample={() =>
                        pureSchemaDefinition ? downloadTemplate(template, !uploadFileTypeXlsx, fileValidator, t) : fileValidator(t("WBH_SCHEMA_NOT_SUITABLE"))
                    }
                />
            )}

            {showToast && (
                <Toast
                    label={showToast}
                    type={showErrorToast ? "error" : ""} 
                    onClose={() => {
                        setShowToast(null);
                    }}
                    isDleteBtn={true}
                ></Toast>
            )}
        </div >
    );
}
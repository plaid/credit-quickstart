import express from "express";
import { v4 as uuidv4 } from "uuid";
import plaidClient from "../plaid.js";
import { getRecord, updateRecord, resetStore } from "../store.js";
import { DEFAULT_BETA_PRODUCTS } from "../cra.js";

const router = express.Router();

router.post("/create", async (req, res, next) => {
  try {
    const { firstName, lastName, dateOfBirth, email, phoneNumber, address, ssn, homeLending, gseSharing, enabledProducts } =
      req.body;

    const clientUserId = "user_" + uuidv4();

    const identityObj = {
      name: {
        given_name: firstName,
        family_name: lastName,
      },
      date_of_birth: dateOfBirth,
      emails: [{ data: email, primary: true }],
      phone_numbers: [{ data: phoneNumber, primary: true }],
      addresses: [
        {
          street_1: address.street,
          city: address.city,
          region: address.state,
          country: "US",
          postal_code: address.postalCode,
          primary: true,
        },
      ],
    };

    if (gseSharing && ssn) {
      const ssnDigits = ssn.replace(/\D/g, "");
      identityObj.id_numbers = [{ value: ssnDigits, type: "us_ssn" }];
    }

    const userCreateRequest = {
      client_user_id: clientUserId,
      identity: identityObj,
      // Teams that used Plaid Check before December 10, 2025 default to the
      // legacy user_token API; this opts them into the user_id API.
      with_upgraded_user: true,
    };

    const userCreateResponse = await plaidClient.userCreate(userCreateRequest);

    const plaidUserId = userCreateResponse.data.user_id;

    await resetStore();
    await updateRecord({
      clientUserId,
      plaidUserId,
      homeLending: !!homeLending,
      gseSharing: !!gseSharing,
      enabledProducts: Array.isArray(enabledProducts) ? enabledProducts : DEFAULT_BETA_PRODUCTS,
    });

    console.log(`Created user with Plaid user_id: ${plaidUserId}`);
    res.json({ status: "success", plaidUserId });
  } catch (error) {
    next(error);
  }
});

router.post("/reset", async (req, res, next) => {
  try {
    await resetStore();
    res.json({ status: "success" });
  } catch (error) {
    next(error);
  }
});

router.get("/status", async (req, res, next) => {
  try {
    const record = getRecord();
    res.json({
      hasUser: !!record.plaidUserId,
      plaidUserId: record.plaidUserId,
      reportReady: record.reportReady,
      homeLending: !!record.homeLending,
      gseSharing: !!record.gseSharing,
      hasEmploymentRefresh: !!record.employmentRefreshReportId,
      enabledProducts: record.enabledProducts ?? DEFAULT_BETA_PRODUCTS,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

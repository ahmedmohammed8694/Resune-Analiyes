view: applications {
  sql_table_name: applications ;;

  dimension: id {
    primary_key: yes
    type: number
    sql: ${TABLE}.id ;;
    description: "Unique application record ID."
  }

  dimension: job_id_hash {
    type: string
    sql: ${TABLE}.job_id_hash ;;
    description: "Deduplication hash for job posting."
  }

  dimension_group: application {
    type: time
    timeframes: [raw, date, week, month, year]
    convert_tz: no
    datatype: date
    sql: ${TABLE}.application_date ;;
    description: "Date the job application was submitted."
  }

  dimension: company_name {
    type: string
    sql: ${TABLE}.company_name ;;
    description: "Hiring company name."
  }

  dimension: job_title {
    type: string
    sql: ${TABLE}.job_title ;;
    description: "Target job title."
  }

  dimension: platform {
    type: string
    sql: ${TABLE}.platform ;;
    description: "Job portal or source platform."
  }

  dimension: portal_category {
    type: string
    sql: ${TABLE}.portal_category ;;
    description: "Indian Job vs International Job classification."
  }

  dimension: location {
    type: string
    sql: ${TABLE}.location ;;
    description: "Job location."
  }

  dimension: country {
    type: string
    sql: ${TABLE}.country ;;
    description: "Target country."
  }

  dimension: status {
    type: string
    sql: ${TABLE}.status ;;
    description: "Current application status."
  }

  dimension: application_method {
    type: string
    sql: ${TABLE}.application_method ;;
    description: "Method used to apply."
  }

  dimension: initial_ats_score {
    type: number
    sql: ${TABLE}.initial_ats_score ;;
    description: "Initial ATS match score."
  }

  dimension: final_ats_score {
    type: number
    sql: ${TABLE}.final_ats_score ;;
    description: "Final ATS match score."
  }

  dimension: recruiter_name {
    type: string
    sql: ${TABLE}.recruiter_name ;;
    description: "Recruiter contact name."
  }

  dimension: recruiter_email {
    type: string
    sql: ${TABLE}.recruiter_email ;;
    description: "Recruiter contact email."
  }

  dimension: email_sent_status {
    type: string
    sql: ${TABLE}.email_sent_status ;;
    description: "Email outreach/reply status."
  }

  dimension: recruiter_phone {
    type: string
    sql: ${TABLE}.recruiter_phone ;;
    description: "Recruiter phone number."
  }

  dimension: whatsapp_sent_status {
    type: string
    sql: ${TABLE}.whatsapp_sent_status ;;
    description: "WhatsApp outreach status."
  }

  dimension: job_url {
    type: string
    sql: ${TABLE}.job_url ;;
    description: "Direct URL to job posting."
  }

  dimension: notes {
    type: string
    sql: ${TABLE}.notes ;;
    description: "Application and recruiter update notes."
  }

  dimension_group: updated {
    type: time
    timeframes: [raw, time, date]
    sql: ${TABLE}.updated_at ;;
    description: "Timestamp of last status update."
  }
}

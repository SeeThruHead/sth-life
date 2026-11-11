Feature: Recording transactions
  Spending is entered in an account's register with a payee, a category and a memo. It lowers the
  account's balance and shows as activity in its category, taking from what is available there.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I assign "300.00" to "Groceries"

  Scenario: Recording spending in a category
    When I record "Corner Store" spending "45.50" in "Groceries" with the memo "weekly shop" on "Chequing"
    Then the register has a cleared "Corner Store" of "$45.50" in "Groceries" with the memo "weekly shop"
    And the account "Chequing" shows "$954.50"
    And "Groceries" in "Bills" has "$300.00" assigned, "-$45.50" activity and "$254.50" available
    And Ready to Assign is "$700.00"
    And the server stores the phone's "v1.TransactionRecorded"
    When I reload the page
    Then "Groceries" in "Bills" has "$300.00" assigned, "-$45.50" activity and "$254.50" available

  @phone
  Scenario: Quick entry on the phone keeps what it recorded through a reload straight after
    When I quickly enter "Corner Store" spending "12.50" in "Groceries"
    And I reload the page
    Then "Groceries" in "Bills" has "$300.00" assigned, "-$12.50" activity and "$287.50" available

  Scenario: Recording income to Ready to Assign
    When I record "Employer" income "2000.00" to "Inflow: Ready to Assign" on "Chequing"
    Then the register has a cleared "Employer" of "$2,000.00" in "Inflow: Ready to Assign" with the memo ""
    And the account "Chequing" shows "$3,000.00"
    And Ready to Assign is "$2,700.00"
    And the server stores the phone's "v1.TransactionRecorded"
